const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  DeleteCommand,
} = require('@aws-sdk/lib-dynamodb');
const { normalizeShelfEntry } = require('./shelfUtils');

class DynamoStorage {
  constructor(docClientOverride = null) {
    this.tableName = process.env.DYNAMODB_TABLE_NAME || 'TheLibraryStuff';
    if (docClientOverride) {
      this.docClient = docClientOverride;
    } else {
      const region = process.env.AWS_REGION || 'us-east-1';
      const client = new DynamoDBClient({ region });
      this.docClient = DynamoDBDocumentClient.from(client, {
        marshallOptions: { removeUndefinedValues: true },
      });
    }
  }

  // --- User operations ---
  async getUserByEmail(email) {
    const cmd = new GetCommand({
      TableName: this.tableName,
      Key: {
        PK: `USER#${email}`,
        SK: `PROFILE`,
      },
    });
    const res = await this.docClient.send(cmd);
    return res.Item || null;
  }

  async createUser(user) {
    const cmd = new PutCommand({
      TableName: this.tableName,
      Item: {
        PK: `USER#${user.email}`,
        SK: `PROFILE`,
        ...user,
      },
    });
    await this.docClient.send(cmd);
    return user;
  }

  // --- Shelf operations ---
  async getShelfEntries(userId) {
    const cmd = new QueryCommand({
      TableName: this.tableName,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `USER#${userId}`,
        ':skPrefix': 'SHELF#',
      },
    });
    const res = await this.docClient.send(cmd);
    return (res.Items || []).map(normalizeShelfEntry);
  }

  async getShelfEntry(userId, shelfEntryId) {
    const cmd = new GetCommand({
      TableName: this.tableName,
      Key: {
        PK: `USER#${userId}`,
        SK: `SHELF#${shelfEntryId}`,
      },
    });
    const res = await this.docClient.send(cmd);
    return res.Item ? normalizeShelfEntry(res.Item) : null;
  }

  async upsertShelfEntry(userId, entry) {
    const normalized = normalizeShelfEntry(entry);
    const cmd = new PutCommand({
      TableName: this.tableName,
      Item: {
        PK: `USER#${userId}`,
        SK: `SHELF#${normalized.shelfEntryId}`,
        ...normalized,
      },
    });
    await this.docClient.send(cmd);
    return normalized;
  }

  async deleteShelfEntry(userId, shelfEntryId) {
    const cmd = new DeleteCommand({
      TableName: this.tableName,
      Key: {
        PK: `USER#${userId}`,
        SK: `SHELF#${shelfEntryId}`,
      },
    });
    await this.docClient.send(cmd);
    return true;
  }

  // --- Notes operations ---
  async getNotes(userId, shelfEntryId = null) {
    const cmd = new QueryCommand({
      TableName: this.tableName,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `USER#${userId}`,
        ':skPrefix': 'NOTE#',
      },
    });
    const res = await this.docClient.send(cmd);
    const items = res.Items || [];
    if (shelfEntryId) {
      return items.filter((n) => n.shelfEntryId === shelfEntryId);
    }
    return items;
  }

  async createNote(userId, note) {
    const cmd = new PutCommand({
      TableName: this.tableName,
      Item: {
        PK: `USER#${userId}`,
        SK: `NOTE#${note.noteId}`,
        ...note,
      },
    });
    await this.docClient.send(cmd);
    return note;
  }

  async deleteNote(userId, noteId) {
    const cmd = new DeleteCommand({
      TableName: this.tableName,
      Key: {
        PK: `USER#${userId}`,
        SK: `NOTE#${noteId}`,
      },
    });
    await this.docClient.send(cmd);
    return true;
  }
}

module.exports = { DynamoStorage };
