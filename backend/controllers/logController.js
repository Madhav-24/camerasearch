const logService = require('../services/logService');

function getLogs(req, res, next) {
  try {
    res.json(logService.getLogs());
  } catch (err) {
    next(err);
  }
}

function clearLogs(req, res, next) {
  try {
    logService.clearLogs();
    res.json({ message: 'Logs cleared successfully' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getLogs,
  clearLogs
};
