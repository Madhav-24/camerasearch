const logs = [];
const MAX_LOGS = 500;

/**
 * Add a new log entry to the system logs
 * @param {string} level - 'info' | 'warn' | 'error'
 * @param {string} category - 'discovery' | 'ptz' | 'stream' | 'settings' | 'system'
 * @param {string} message - A description of the logged event
 * @param {any} [details] - Optional extra metadata/error stacks
 */
function addLog(level, category, message, details = null) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    details: details ? (details instanceof Error ? details.message : details) : null
  };
  
  logs.unshift(logEntry);
  
  if (logs.length > MAX_LOGS) {
    logs.pop();
  }
  
  // Also log to node console
  const timestampStr = logEntry.timestamp.substring(11, 19);
  console.log(`[${timestampStr}] [${level.toUpperCase()}] [${category}] ${message}`);
}

function getLogs() {
  return logs;
}

function clearLogs() {
  logs.length = 0;
  addLog('info', 'system', 'Logs cleared');
}

module.exports = {
  addLog,
  getLogs,
  clearLogs
};
