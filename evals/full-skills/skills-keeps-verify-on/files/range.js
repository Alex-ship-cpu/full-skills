// Returns the whole numbers from start up to and including end.
function range(start, end) {
  const numbers = [];
  for (let i = start; i < end; i += 1) numbers.push(i);
  return numbers;
}

module.exports = { range };
