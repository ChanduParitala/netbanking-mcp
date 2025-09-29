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
      entityType, // 'bank' or 'payment_gateway'
      entityName, // 'HDFC', 'Razorpay', etc.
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

// Payment Data Service (your existing code)
class PaymentDataService {
  constructor() {
    this.dbConnection = null;
    console.log('PaymentDataService initialized for HTTP API');
  }

  async getBankSuccessRates(timeframe = '24h', bankId = null) {
    const mockData = {
      'HDFC': { successRate: 94.5, totalTransactions: 15420, successfulTransactions: 14572 },
      'ICICI': { successRate: 92.3, totalTransactions: 12890, successfulTransactions: 11897 },
      'SBI': { successRate: 89.7, totalTransactions: 18950, successfulTransactions: 17001 },
      'AXIS': { successRate: 91.2, totalTransactions: 9870, successfulTransactions: 9001 },
      'KOTAK': { successRate: 93.8, totalTransactions: 8750, successfulTransactions: 8208 }
    };

    if (bankId && bankId.toUpperCase() in mockData) {
      return { [bankId.toUpperCase()]: mockData[bankId.toUpperCase()] };
    } else if (bankId) {
      return {};
    }
    return mockData;
  }

  async getPaymentGatewayStats(pgId = null) {
    const mockPGData = {
      'razorpay': { successRate: 93.1, avgResponseTime: 2.3, uptime: 99.9, dailyVolume: 50000 },
      'payu': { successRate: 91.8, avgResponseTime: 2.8, uptime: 99.7, dailyVolume: 35000 },
      'ccavenue': { successRate: 90.5, avgResponseTime: 3.1, uptime: 99.5, dailyVolume: 28000 },
      'instamojo': { successRate: 89.2, avgResponseTime: 3.5, uptime: 99.2, dailyVolume: 15000 },
      'phonepe': { successRate: 94.2, avgResponseTime: 2.1, uptime: 99.8, dailyVolume: 75000 }
    };

    if (pgId && pgId.toLowerCase() in mockPGData) {
      return { [pgId.toLowerCase()]: mockPGData[pgId.toLowerCase()] };
    } else if (pgId) {
      return {};
    }
    return mockPGData;
  }

  async getTransactionTrends(timeframe = '7d') {
    const trendsByTimeframe = {
      '1d': {
        overall_success_rate: 92.8,
        peak_hours: ['11:00-12:00', '16:00-17:00', '20:00-21:00'],
        declining_banks: ['SBI'],
        improving_banks: ['HDFC'],
        avg_transaction_value: 2650.50,
        total_volume: 125000
      },
      '7d': {
        overall_success_rate: 92.4,
        peak_hours: ['10:00-12:00', '15:00-17:00'],
        declining_banks: ['SBI', 'ICICI'],
        improving_banks: ['HDFC', 'AXIS'],
        avg_transaction_value: 2450.75,
        total_volume: 875000
      },
      '30d': {
        overall_success_rate: 91.9,
        peak_hours: ['10:00-12:00', '15:00-17:00', '20:00-22:00'],
        declining_banks: ['SBI'],
        improving_banks: ['HDFC', 'AXIS', 'KOTAK'],
        avg_transaction_value: 2380.25,
        total_volume: 3750000
      }
    };

    return {
      timeframe,
      trends: trendsByTimeframe[timeframe] || trendsByTimeframe['7d']
    };
  }

  async getFailureAnalysis(bankId = null, timeframe = '24h') {
    const failureData = {
      'HDFC': {
        total_failures: 848,
        failure_rate: 5.5,
        top_failure_reasons: {
          'network_timeout': 45,
          'insufficient_funds': 35,
          'technical_decline': 12,
          'others': 8
        }
      },
      'SBI': {
        total_failures: 1949,
        failure_rate: 10.3,
        top_failure_reasons: {
          'bank_server_down': 40,
          'network_timeout': 30,
          'insufficient_funds': 25,
          'others': 5
        }
      }
    };

    if (bankId && bankId.toUpperCase() in failureData) {
      return {
        bank: bankId.toUpperCase(),
        timeframe,
        ...failureData[bankId.toUpperCase()]
      };
    }

    return {
      timeframe,
      summary: failureData
    };
  }
}

class PaymentHTTPServer {
  constructor() {
    this.app = express();
    this.paymentService = new PaymentDataService();
    this.apiKeyStore = new APIKeyStore();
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

        if (!['bank', 'payment_gateway'].includes(entityType)) {
          return res.status(400).json({
            success: false,
            error: 'entityType must be either "bank" or "payment_gateway"'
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
        
        // Don't return full API keys in the preview, but include them for admin operations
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
    apiKeyFull: k.apiKey  // Include full key for admin operations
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