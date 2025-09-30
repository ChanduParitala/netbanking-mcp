#!/usr/bin/env node

import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

// Simple file-based storage (replace with database in production)
class APIKeyStore {
  constructor() {
    this.storePath = path.join(process.cwd(), 'api-keys.json');
    this.keys = new Map();
    this.loadKeys();
  }

  async loadKeys() {
    try {
      const data = await fs.readFile(this.storePath, 'utf-8');
      const keys = JSON.parse(data);
      this.keys = new Map(Object.entries(keys));
      console.log(`Loaded ${this.keys.size} API keys from storage`);
    } catch (error) {
      console.log('No existing API keys found, starting fresh');
      this.keys = new Map();
    }
  }

  async saveKeys() {
    const keysObj = Object.fromEntries(this.keys);
    await fs.writeFile(this.storePath, JSON.stringify(keysObj, null, 2));
  }

  generateKey() {
    return 'pk_' + crypto.randomBytes(32).toString('hex');
  }

  async createKey(entityType, entityName, entityId, createdBy) {
    const apiKey = this.generateKey();
    const keyData = {
      apiKey,
      entityType, // 'bank', 'payment_gateway', or 'merchant'
      entityName, // 'HDFC', 'Razorpay', 'MyAwesomeStore' etc.
      entityId,   // Unique identifier
      createdBy,  // Email or username
      createdAt: new Date().toISOString(),
      lastUsed: null,
      isActive: true,
      usageCount: 0
    };

    this.keys.set(apiKey, keyData);
    await this.saveKeys();
    
    console.log(`Created API key for ${entityType}: ${entityName}`);
    return keyData;
  }

  async validateKey(apiKey) {
    const keyData = this.keys.get(apiKey);
    
    if (!keyData) {
      return { valid: false, error: 'Invalid API key' };
    }

    if (!keyData.isActive) {
      return { valid: false, error: 'API key is inactive' };
    }

    // Update usage stats
    keyData.lastUsed = new Date().toISOString();
    keyData.usageCount++;
    await this.saveKeys();

    return { valid: true, keyData };
  }

  async listKeys(entityType = null) {
    const allKeys = Array.from(this.keys.values());
    
    if (entityType) {
      return allKeys.filter(k => k.entityType === entityType);
    }
    
    return allKeys;
  }

  async revokeKey(apiKey) {
    const keyData = this.keys.get(apiKey);
    if (keyData) {
      keyData.isActive = false;
      await this.saveKeys();
      return true;
    }
    return false;
  }

  async deleteKey(apiKey) {
    const result = this.keys.delete(apiKey);
    if (result) {
      await this.saveKeys();
    }
    return result;
  }
}

class MerchantStore {
  constructor() {
    this.storePath = path.join(process.cwd(), 'merchants.json');
    this.merchants = [];
    this.loadMerchants();
  }

  async loadMerchants() {
    try {
      const data = await fs.readFile(this.storePath, 'utf-8');
      this.merchants = JSON.parse(data);
      console.log(`Loaded ${this.merchants.length} merchants from storage`);
    } catch (error) {
      console.log('No existing merchants found, starting fresh');
      this.merchants = [];
    }
  }

  async saveMerchants() {
    await fs.writeFile(this.storePath, JSON.stringify(this.merchants, null, 2));
  }

  async addMerchant(merchantData) {
    // Check if merchant ID already exists
    const existingMerchant = this.merchants.find(m => m.id === merchantData.id);
    
    if (existingMerchant) {
      throw new Error(`Merchant ID '${merchantData.id}' already exists. Please use a unique ID.`);
    }
    
    this.merchants.push(merchantData);
    await this.saveMerchants();
    console.log(`Saved merchant: ${merchantData.name} (${merchantData.id})`);
    return merchantData;
}

  async listMerchants() {
    return this.merchants;
  }
}

class PaymentDataService {
  constructor() {
    console.log('PaymentDataService initialized with dynamic data generation');
    
    this.bankData = {
      'HDFC': { successRate: 94.5, totalTransactions: 15420, successfulTransactions: 14572, baseline: 94.5, trend: 0 },
      'ICICI': { successRate: 92.3, totalTransactions: 12890, successfulTransactions: 11897, baseline: 92.3, trend: 0 },
      'SBI': { successRate: 89.7, totalTransactions: 18950, successfulTransactions: 17001, baseline: 89.7, trend: 0 },
      'AXIS': { successRate: 91.2, totalTransactions: 9870, successfulTransactions: 9001, baseline: 91.2, trend: 0 },
      'KOTAK': { successRate: 93.8, totalTransactions: 8750, successfulTransactions: 8208, baseline: 93.8, trend: 0 }
    };

    this.pgData = {
  'razorpay': { successRate: 92.5, avgResponseTime: 2.3, uptime: 99.9, dailyVolume: 50000, baseline: 92.5, trend: 0 },
  'payu': { successRate: 91.2, avgResponseTime: 2.8, uptime: 99.7, dailyVolume: 35000, baseline: 91.2, trend: 0 },
  'stripe': { successRate: 93.8, avgResponseTime: 2.0, uptime: 99.95, dailyVolume: 65000, baseline: 93.8, trend: 0 },
  'cashfree': { successRate: 90.8, avgResponseTime: 2.5, uptime: 99.6, dailyVolume: 42000, baseline: 90.8, trend: 0 }
};
    
    setInterval(() => this._updateMockData(), 10000);
  }

  _updateMockData() {
    const now = new Date();
    const hour = now.getHours();
    
    const isPeakHour = (hour >= 10 && hour <= 12) || (hour >= 15 && hour <= 17) || (hour >= 20 && hour <= 22);
    const loadFactor = isPeakHour ? 1.5 : 1.0;
    
    for (const bank in this.bankData) {
      const data = this.bankData[bank];
      
      if (Math.random() < 0.2) {
        data.trend = (Math.random() - 0.5) * 0.3;
      }
      
      const noise = (Math.random() - 0.5) * 0.4 * loadFactor;
      const change = data.trend + noise;
      data.successRate = Math.max(87.0, Math.min(97.0, data.successRate + change));
      data.successRate = parseFloat(data.successRate.toFixed(1));
      
      const newTxns = Math.floor(Math.random() * 13) + 3;
      const successfulTxns = Math.floor(newTxns * (data.successRate / 100));
      data.totalTransactions += newTxns;
      data.successfulTransactions += successfulTxns;
    }

    for (const pg in this.pgData) {
      const data = this.pgData[pg];
      
      if (Math.random() < 0.15) {
        data.trend = (Math.random() - 0.5) * 0.25;
      }
      
      const noise = (Math.random() - 0.5) * 0.3 * loadFactor;
      data.successRate = Math.max(90.0, Math.min(98.0, data.successRate + data.trend + noise));
      data.successRate = parseFloat(data.successRate.toFixed(1));
      
      const rtNoise = (Math.random() - 0.5) * 0.3 * loadFactor;
      data.avgResponseTime = Math.max(1.5, Math.min(4.5, data.avgResponseTime + rtNoise));
      data.avgResponseTime = parseFloat(data.avgResponseTime.toFixed(1));
      
      const volumeChange = Math.floor((Math.random() - 0.5) * 1000 * loadFactor);
      data.dailyVolume = Math.max(20000, data.dailyVolume + volumeChange);
      
      const uptimeChange = (Math.random() - 0.5) * 0.05;
      data.uptime = Math.max(99.0, Math.min(100.0, data.uptime + uptimeChange));
      data.uptime = parseFloat(data.uptime.toFixed(1));
    }

    console.log(`[${now.toLocaleTimeString()}] Data updated - Peak hour: ${isPeakHour}`);
  }

  async getBankSuccessRates(timeframe = '24h', bankId = null) {
    if (bankId && bankId.toUpperCase() in this.bankData) {
      return { [bankId.toUpperCase()]: this.bankData[bankId.toUpperCase()] };
    } else if (bankId) {
      return {};
    }
    return this.bankData;
  }

  async getPaymentGatewayStats(pgId = null) {
    if (pgId && pgId.toLowerCase() in this.pgData) {
      return { [pgId.toLowerCase()]: this.pgData[pgId.toLowerCase()] };
    } else if (pgId) {
      return {};
    }
    return this.pgData;
  }
}

class PaymentHTTPServer {
  constructor() {
    this.app = express();
    this.paymentService = new PaymentDataService();
    this.apiKeyStore = new APIKeyStore();
    this.merchantStore = new MerchantStore();
    this.setupMiddleware();
    this.setupRoutes();
}

  setupMiddleware() {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.static('public')); // Serve frontend
    
    // Request logging
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });
  }

  // Authentication middleware
  authenticateAPIKey(req, res, next) {
    const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: 'API key required. Please provide X-API-Key header.'
      });
    }

    this.apiKeyStore.validateKey(apiKey).then(validation => {
      if (!validation.valid) {
        return res.status(403).json({
          success: false,
          error: validation.error
        });
      }

      // Attach key data to request
      req.apiKeyData = validation.keyData;
      next();
    }).catch(error => {
      res.status(500).json({
        success: false,
        error: 'Authentication error'
      });
    });
  }

  setupRoutes() {
    // Public routes (no auth required)
    
    // Health check
    this.app.get('/', (req, res) => {
      res.json({
        service: 'Payment Success Tracker API',
        version: '2.0.0',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        endpoints: {
          public: [
            'GET / - Health check',
            'POST /api/keys/create - Create API key',
            'GET /api/keys/list - List all API keys (admin)',
          ],
          protected: [
            'GET /api/banks/success-rates - Get bank success rates',
            'GET /api/payment-gateways/stats - Get payment gateway stats',
            'GET /api/transactions/trends - Get transaction trends',
            'GET /api/banks/failure-analysis - Get failure analysis'
          ]
        },
        authentication: 'Include X-API-Key header with your API key'
      });
    });

    // API Key Management Routes (should be protected with admin auth in production)
    
    // Create API key
    this.app.post('/api/keys/create', async (req, res) => {
      try {
        const { entityType, entityName, entityId, createdBy } = req.body;

        // Validation
        if (!entityType || !entityName || !entityId || !createdBy) {
          return res.status(400).json({
            success: false,
            error: 'Missing required fields: entityType, entityName, entityId, createdBy'
          });
        }

        if (!['bank', 'payment_gateway', 'merchant'].includes(entityType)) {
          return res.status(400).json({
            success: false,
            error: 'entityType must be one of "bank", "payment_gateway", or "merchant"'
          });
        }

        const keyData = await this.apiKeyStore.createKey(
          entityType,
          entityName,
          entityId,
          createdBy
        );

        res.json({
          success: true,
          message: 'API key created successfully',
          data: {
            apiKey: keyData.apiKey,
            entityType: keyData.entityType,
            entityName: keyData.entityName,
            entityId: keyData.entityId,
            createdAt: keyData.createdAt,
            warning: 'Please save this API key securely. You will not be able to see it again!'
          }
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // List API keys (admin only - should add proper admin auth)
    this.app.get('/api/keys/list', async (req, res) => {
      try {
        const { entityType } = req.query;
        const keys = await this.apiKeyStore.listKeys(entityType);
        
        const safeKeys = keys.map(k => ({
            entityType: k.entityType,
            entityName: k.entityName,
            entityId: k.entityId,
            createdBy: k.createdBy,
            createdAt: k.createdAt,
            lastUsed: k.lastUsed,
            usageCount: k.usageCount,
            isActive: k.isActive,
            apiKeyPreview: k.apiKey.substring(0, 15) + '...',
            apiKeyFull: k.apiKey 
        }));

        res.json({
          success: true,
          count: safeKeys.length,
          data: safeKeys
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // Revoke API key
    this.app.post('/api/keys/revoke', async (req, res) => {
      try {
        const { apiKey } = req.body;
        
        if (!apiKey) {
          return res.status(400).json({
            success: false,
            error: 'apiKey is required'
          });
        }

        const result = await this.apiKeyStore.revokeKey(apiKey);
        
        if (result) {
          res.json({
            success: true,
            message: 'API key revoked successfully'
          });
        } else {
          res.status(404).json({
            success: false,
            error: 'API key not found'
          });
        }
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // Delete API key
    this.app.delete('/api/keys/delete', async (req, res) => {
      try {
        const { apiKey } = req.body;
        
        if (!apiKey) {
          return res.status(400).json({
            success: false,
            error: 'apiKey is required'
          });
        }

        const result = await this.apiKeyStore.deleteKey(apiKey);
        
        if (result) {
          res.json({
            success: true,
            message: 'API key deleted successfully'
          });
        } else {
          res.status(404).json({
            success: false,
            error: 'API key not found'
          });
        }
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // Protected Routes - Require API Key Authentication
    
    // Bank success rates
    this.app.get('/api/banks/success-rates', 
      this.authenticateAPIKey.bind(this),
      async (req, res) => {
        try {
          const { timeframe = '24h', bank_id } = req.query;
          const data = await this.paymentService.getBankSuccessRates(timeframe, bank_id);
          
          res.json({
            success: true,
            timeframe,
            bank_filter: bank_id || 'all',
            data,
            metadata: {
              timestamp: new Date().toISOString(),
              source: 'payment-success-tracker-http',
              requestedBy: {
                entityType: req.apiKeyData.entityType,
                entityName: req.apiKeyData.entityName
              }
            }
          });
        } catch (error) {
          res.status(500).json({
            success: false,
            error: error.message
          });
        }
      }
    );

    // Payment gateway stats
    this.app.get('/api/payment-gateways/stats',
      this.authenticateAPIKey.bind(this),
      async (req, res) => {
        try {
          const { pg_id } = req.query;
          const data = await this.paymentService.getPaymentGatewayStats(pg_id);
          
          res.json({
            success: true,
            gateway_filter: pg_id || 'all',
            data,
            metadata: {
              timestamp: new Date().toISOString(),
              source: 'payment-success-tracker-http',
              requestedBy: {
                entityType: req.apiKeyData.entityType,
                entityName: req.apiKeyData.entityName
              }
            }
          });
        } catch (error) {
          res.status(500).json({
            success: false,
            error: error.message
          });
        }
      }
    );

    this.app.post('/api/merchants/save', async (req, res) => {
    try {
        const merchantData = req.body;
        await this.merchantStore.addMerchant(merchantData);
        res.json({ success: true, message: 'Merchant saved successfully' });
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

this.app.get('/api/merchants/list', async (req, res) => {
    try {
        const merchants = await this.merchantStore.listMerchants();
        res.json({ success: true, data: merchants });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

    // Transaction trends
    this.app.get('/api/transactions/trends',
      this.authenticateAPIKey.bind(this),
      async (req, res) => {
        try {
          const { timeframe = '7d' } = req.query;
          const data = await this.paymentService.getTransactionTrends(timeframe);
          
          res.json({
            success: true,
            data,
            metadata: {
              timestamp: new Date().toISOString(),
              source: 'payment-success-tracker-http',
              requestedBy: {
                entityType: req.apiKeyData.entityType,
                entityName: req.apiKeyData.entityName
              }
            }
          });
        } catch (error) {
          res.status(500).json({
            success: false,
            error: error.message
          });
        }
      }
    );

    // Failure analysis
    this.app.get('/api/banks/failure-analysis',
      this.authenticateAPIKey.bind(this),
      async (req, res) => {
        try {
          const { bank_id, timeframe = '24h' } = req.query;
          const data = await this.paymentService.getFailureAnalysis(bank_id, timeframe);
          
          res.json({
            success: true,
            data,
            metadata: {
              timestamp: new Date().toISOString(),
              source: 'payment-success-tracker-http',
              requestedBy: {
                entityType: req.apiKeyData.entityType,
                entityName: req.apiKeyData.entityName
              }
            }
          });
        } catch (error) {
          res.status(500).json({
            success: false,
            error: error.message
          });
        }
      }
    );

    // MCP-compatible tool execution endpoint
    this.app.post('/api/tools/execute',
      this.authenticateAPIKey.bind(this),
      async (req, res) => {
        try {
          const { tool_name, arguments: args = {} } = req.body;
          
          let result;
          switch (tool_name) {
            case 'get_bank_success_rates':
              result = await this.paymentService.getBankSuccessRates(args.timeframe, args.bank_id);
              break;
            case 'get_payment_gateway_stats':
              result = await this.paymentService.getPaymentGatewayStats(args.pg_id);
              break;
            case 'get_transaction_trends':
              result = await this.paymentService.getTransactionTrends(args.timeframe);
              break;
            case 'get_failure_analysis':
              result = await this.paymentService.getFailureAnalysis(args.bank_id, args.timeframe);
              break;
            default:
              return res.status(400).json({
                success: false,
                error: `Unknown tool: ${tool_name}`
              });
          }

          res.json({
            success: true,
            tool_name,
            arguments: args,
            data: result,
            metadata: {
              timestamp: new Date().toISOString(),
              source: 'payment-success-tracker-http',
              requestedBy: {
                entityType: req.apiKeyData.entityType,
                entityName: req.apiKeyData.entityName
              }
            }
          });
        } catch (error) {
          res.status(500).json({
            success: false,
            error: error.message
          });
        }
      }
    );

    // Error handling
    this.app.use((err, req, res, next) => {
      console.error('Error:', err);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        success: false,
        error: 'Endpoint not found'
      });
    });
  }

  start(port = 3000) {
    this.app.listen(port, '0.0.0.0', () => {
      console.log(`Payment Success Tracker HTTP API running on port ${port}`);
      console.log(`Access it at: http://localhost:${port}`);
      console.log(`API Key Management UI: http://localhost:${port}/admin.html`);
    });
  }
}

// Start the server
const server = new PaymentHTTPServer();
const port = process.env.PORT || 3000;
server.start(port);