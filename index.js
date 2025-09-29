#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/http-server.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

// Your payment processing database/API connection
class PaymentDataService {
  constructor() {
    // Initialize your database connection or API client
    this.dbConnection = null; // Replace with actual DB connection
    console.error('PaymentDataService initialized');
  }

  async getBankSuccessRates(timeframe = '24h', bankId = null) {
    console.error(`Getting bank success rates for timeframe: ${timeframe}, bankId: ${bankId}`);
    
    // Mock data - replace with actual database query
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
    console.error(`Getting payment gateway stats for pgId: ${pgId}`);
    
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
    console.error(`Getting transaction trends for timeframe: ${timeframe}`);
    
    // Mock trending data with more realistic patterns
    const trendsByTimeframe = {
      '1d': {
        overall_success_rate: 92.8,
        peak_hours: ['11:00-12:00', '16:00-17:00', '20:00-21:00'],
        declining_banks: ['SBI'],
        improving_banks: ['HDFC'],
        avg_transaction_value: 2650.50,
        total_volume: 125000,
        failed_transaction_reasons: {
          'insufficient_funds': 35,
          'network_timeout': 25,
          'bank_downtime': 20,
          'invalid_credentials': 15,
          'others': 5
        }
      },
      '7d': {
        overall_success_rate: 92.4,
        peak_hours: ['10:00-12:00', '15:00-17:00'],
        declining_banks: ['SBI', 'ICICI'],
        improving_banks: ['HDFC', 'AXIS'],
        avg_transaction_value: 2450.75,
        total_volume: 875000,
        failed_transaction_reasons: {
          'insufficient_funds': 32,
          'network_timeout': 28,
          'bank_downtime': 18,
          'invalid_credentials': 12,
          'others': 10
        }
      },
      '30d': {
        overall_success_rate: 91.9,
        peak_hours: ['10:00-12:00', '15:00-17:00', '20:00-22:00'],
        declining_banks: ['SBI'],
        improving_banks: ['HDFC', 'AXIS', 'KOTAK'],
        avg_transaction_value: 2380.25,
        total_volume: 3750000,
        failed_transaction_reasons: {
          'insufficient_funds': 30,
          'network_timeout': 25,
          'bank_downtime': 22,
          'invalid_credentials': 13,
          'others': 10
        }
      }
    };

    return {
      timeframe,
      trends: trendsByTimeframe[timeframe] || trendsByTimeframe['7d']
    };
  }

  async getFailureAnalysis(bankId = null, timeframe = '24h') {
    console.error(`Getting failure analysis for bank: ${bankId}, timeframe: ${timeframe}`);
    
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

class PaymentMCPServer {
  constructor() {
    console.error('Initializing Payment MCP Server...');
    
    this.server = new Server(
      {
        name: 'payment-success-tracker',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.paymentService = new PaymentDataService();
    this.setupToolHandlers();
    
    console.error('Payment MCP Server initialized successfully');
  }

  setupToolHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      console.error('Listing available tools...');
      return {
        tools: [
          {
            name: 'get_bank_success_rates',
            description: 'Get success rates for banks in payment processing. Returns transaction success rates, total transactions, and successful transactions for Indian banks like HDFC, ICICI, SBI, AXIS, KOTAK.',
            inputSchema: {
              type: 'object',
              properties: {
                timeframe: {
                  type: 'string',
                  description: 'Time period for data (1h, 24h, 7d, 30d)',
                  enum: ['1h', '24h', '7d', '30d'],
                  default: '24h'
                },
                bank_id: {
                  type: 'string',
                  description: 'Specific bank ID to query (HDFC, ICICI, SBI, AXIS, KOTAK) - optional'
                }
              }
            }
          },
          {
            name: 'get_payment_gateway_stats',
            description: 'Get performance statistics for payment gateways including success rates, response times, uptime, and daily volume for gateways like Razorpay, PayU, CCAvenue, Instamojo, PhonePe.',
            inputSchema: {
              type: 'object',
              properties: {
                pg_id: {
                  type: 'string',
                  description: 'Specific payment gateway ID (razorpay, payu, ccavenue, instamojo, phonepe) - optional'
                }
              }
            }
          },
          {
            name: 'get_transaction_trends',
            description: 'Get transaction trends and insights including peak hours, declining/improving banks, average transaction values, and failure reason analysis.',
            inputSchema: {
              type: 'object',
              properties: {
                timeframe: {
                  type: 'string',
                  description: 'Time period for trends (1d, 7d, 30d)',
                  enum: ['1d', '7d', '30d'],
                  default: '7d'
                }
              }
            }
          },
          {
            name: 'get_failure_analysis',
            description: 'Get detailed failure analysis for banks including failure rates and top failure reasons.',
            inputSchema: {
              type: 'object',
              properties: {
                bank_id: {
                  type: 'string',
                  description: 'Specific bank ID to analyze (HDFC, ICICI, SBI, AXIS, KOTAK) - optional'
                },
                timeframe: {
                  type: 'string',
                  description: 'Time period for analysis (24h, 7d, 30d)',
                  enum: ['24h', '7d', '30d'],
                  default: '24h'
                }
              }
            }
          }
        ]
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      console.error(`Executing tool: ${name} with args:`, JSON.stringify(args));

      try {
        switch (name) {
          case 'get_bank_success_rates':
            const bankData = await this.paymentService.getBankSuccessRates(
              args?.timeframe || '24h',
              args?.bank_id
            );
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    timeframe: args?.timeframe || '24h',
                    bank_filter: args?.bank_id || 'all',
                    data: bankData,
                    metadata: {
                      timestamp: new Date().toISOString(),
                      source: 'payment-success-tracker'
                    }
                  }, null, 2)
                }
              ]
            };

          case 'get_payment_gateway_stats':
            const pgData = await this.paymentService.getPaymentGatewayStats(args?.pg_id);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    gateway_filter: args?.pg_id || 'all',
                    data: pgData,
                    metadata: {
                      timestamp: new Date().toISOString(),
                      source: 'payment-success-tracker'
                    }
                  }, null, 2)
                }
              ]
            };

          case 'get_transaction_trends':
            const trendData = await this.paymentService.getTransactionTrends(
              args?.timeframe || '7d'
            );
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    data: trendData,
                    metadata: {
                      timestamp: new Date().toISOString(),
                      source: 'payment-success-tracker'
                    }
                  }, null, 2)
                }
              ]
            };

          case 'get_failure_analysis':
            const failureData = await this.paymentService.getFailureAnalysis(
              args?.bank_id,
              args?.timeframe || '24h'
            );
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    success: true,
                    data: failureData,
                    metadata: {
                      timestamp: new Date().toISOString(),
                      source: 'payment-success-tracker'
                    }
                  }, null, 2)
                }
              ]
            };

          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        console.error(`Error executing tool ${name}:`, error);
        throw new McpError(
          ErrorCode.InternalError,
          `Error executing tool ${name}: ${error.message}`
        );
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Payment MCP Server running on stdio');
  }
}

// Start the server
const server = new PaymentMCPServer();
server.run().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});