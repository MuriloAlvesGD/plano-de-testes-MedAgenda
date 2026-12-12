/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 94.3435159018526, "KoPercent": 5.6564840981474};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.8271005531592405, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.7161411217368829, 500, 1500, "02 Painel inicial"], "isController": false}, {"data": [0.8876651721111191, 500, 1500, "04 Médicos ativos"], "isController": false}, {"data": [0.8448112755664128, 500, 1500, "06 Agenda do dia (RNF03)"], "isController": false}, {"data": [0.8193388469146984, 500, 1500, "05 Horários livres (RNF03)"], "isController": false}, {"data": [0.262, 500, 1500, "01 Login"], "isController": false}, {"data": [0.8818828861793416, 500, 1500, "03 Notificações não lidas"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 423567, 23959, 5.6564840981474, 1131.6074788640462, 0, 30013, 72.0, 2876.4000000020606, 16920.550000000007, 25191.970000000005, 261.8220052702274, 431.15700542495455, 116.58223802373116], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["02 Painel inicial", 85118, 4799, 5.638055405437158, 1393.0543363330773, 1, 30005, 724.0, 2702.9000000000015, 23750.35000000001, 30002.0, 52.69094105557687, 206.59996945453813, 22.728507717807133], "isController": false}, {"data": ["04 Médicos ativos", 84306, 4562, 5.411240006642469, 941.7426873532222, 0, 30013, 248.0, 620.0, 18955.35000000001, 30001.0, 52.26208032909749, 73.18506987289224, 22.49486300951902], "isController": false}, {"data": ["06 Agenda do dia (RNF03)", 83508, 4355, 5.215069214925516, 1006.9241629544507, 1, 30003, 295.0, 1023.0, 18982.25000000001, 30001.0, 51.90559184109833, 105.37232558847377, 23.26984820409095], "isController": false}, {"data": ["05 Horários livres (RNF03)", 83914, 5032, 5.996615582620302, 995.7153275973072, 1, 30012, 363.0, 1045.0, 18212.9, 30001.0, 52.10955712403235, 29.74477931806863, 24.96248979930766], "isController": false}, {"data": ["01 Login", 2000, 463, 23.15, 11677.695999999982, 2, 30004, 7770.5, 30001.0, 30002.0, 30002.0, 1.459077614904186, 1.9853059257154404, 0.30336275441753985], "isController": false}, {"data": ["03 Notificações não lidas", 84721, 4748, 5.604277569905927, 1066.4056845410228, 1, 30011, 258.0, 716.0, 21256.450000000037, 30002.0, 52.486025265106434, 15.834871370835845, 23.26161671133894], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": [{"data": ["Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 284, 1.1853583204641263, 0.06704960490312041], "isController": false}, {"data": ["401/Unauthorized", 18554, 77.44062773905422, 4.380416793565127], "isController": false}, {"data": ["404/Not Found", 603, 2.5167995325347468, 0.14236236534007607], "isController": false}, {"data": ["Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 4518, 18.85721440794691, 1.0666553343390774], "isController": false}]}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 423567, 23959, "401/Unauthorized", 18554, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 4518, "404/Not Found", 603, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 284, "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": ["02 Painel inicial", 85118, 4799, "401/Unauthorized", 3791, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 945, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 63, "", "", "", ""], "isController": false}, {"data": ["04 Médicos ativos", 84306, 4562, "401/Unauthorized", 3748, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 761, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 53, "", "", "", ""], "isController": false}, {"data": ["06 Agenda do dia (RNF03)", 83508, 4355, "401/Unauthorized", 3550, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 751, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 54, "", "", "", ""], "isController": false}, {"data": ["05 Horários livres (RNF03)", 83914, 5032, "401/Unauthorized", 3649, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 727, "404/Not Found", 603, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 53, "", ""], "isController": false}, {"data": ["01 Login", 2000, 463, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 459, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 4, "", "", "", "", "", ""], "isController": false}, {"data": ["03 Notificações não lidas", 84721, 4748, "401/Unauthorized", 3816, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 875, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 57, "", "", "", ""], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
