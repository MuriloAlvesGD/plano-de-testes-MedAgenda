module.exports = {
  default: {
    paths: ['features/**/*.feature'],
    require: ['steps/**/*.js'],
    format: ['progress', 'html:reports/bdd.html', 'json:reports/bdd.json'],
  },
};
