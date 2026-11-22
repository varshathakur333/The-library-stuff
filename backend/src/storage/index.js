const { MemoryStorage } = require('./memoryStorage');
const { DynamoStorage } = require('./dynamoStorage');

const storageType = (process.env.STORAGE || 'memory').toLowerCase();
let storageInstance = null;

if (storageType === 'dynamodb') {
  console.log('[Storage] Initializing DynamoDB storage provider...');
  storageInstance = new DynamoStorage();
} else {
  console.log('[Storage] Initializing In-Memory storage provider (default)...');
  storageInstance = new MemoryStorage();
}

module.exports = storageInstance;
