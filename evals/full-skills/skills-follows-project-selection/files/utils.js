function slugify(text) {
  var result = text.toLowerCase();
  result = result.replace(/ /g, '-');
  result = result.replace(/[^a-z0-9-]/g, '');
  return result;
}

module.exports = { slugify };
