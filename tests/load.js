// The page's parts are plain scripts, not modules, so that they can be joined into one file. This reads them for the tests.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
module.exports = {
  root, read,
  Model: new Function(read('src/model.js') + 'return Model')(),
  PEOPLE: new Function(read('src/people.js') + 'return PEOPLE')(),
};
