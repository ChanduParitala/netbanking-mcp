#!/usr/bin/env node

import { Client } from '@modelcontextprotocol/sdk/client/http-server.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';

class MCPTestClient {
  constructor() {
    this.client = null;
    this.transport = null;
  }

  async connect(serverPath) {
    console.log(`Connecting to MCP server: ${serverPath}`);
    
    // Spawn the MCP server process
    const serverProcess = spawn('node', [serverPath], {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Create transport using the server's stdio
    this.transport = new StdioClientTransport(
      serverProcess.stdout,
      serverProcess.stdin
    );

    // Create client
    this.client = new Client({
      name: 'mcp-test-client',
      version: '1.0.0'
    }, {
      capabilities: {}
    });

    // Connect
    await this.client.connect(this.transport);
    console.log('Connected to MCP server successfully!');

    // Handle server process errors
    serverProcess.stderr.on('data', (data) => {
      console.log('Server log:', data.toString());
    });

    return this.client;
  }

  async listTools() {
    if (!this.client) {
      throw new Error('Not connected to server');
    }

    console.log('\n=== Listing Available Tools ===');
    const result = await this.client.request({
      method: 'tools/list',
      params: {}
    });

    console.log('Available tools:');
    result.tools.forEach(tool => {
      console.log(`- ${tool.name}: ${tool.description}`);
    });

    return result.tools;
  }

  async callTool(toolName, args = {}) {
    if (!this.client) {
      throw new Error('Not connected to server');
    }

    console.log(`\n=== Calling Tool: ${toolName} ===`);
    console.log('Arguments:', JSON.stringify(args, null, 2));

    const result = await this.client.request({
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: args
      }
    });

    console.log('Result:');
    result.content.forEach(content => {
      if (content.type === 'text') {
        console.log(JSON.parse(content.text));
      }
    });

    return result;
  }

  async runTests() {
    try {
      // List available tools
      await this.listTools();

      // Test bank success rates
      await this.callTool('get_bank_success_rates', {
        timeframe: '24h'
      });

      // Test specific bank
      await this.callTool('get_bank_success_rates', {
        timeframe: '7d',
        bank_id: 'HDFC'
      });

      // Test payment gateway stats
      await this.callTool('get_payment_gateway_stats');

      // Test transaction trends
      await this.callTool('get_transaction_trends', {
        timeframe: '7d'
      });

      // Test failure analysis
      await this.callTool('get_failure_analysis', {
        bank_id: 'SBI',
        timeframe: '24h'
      });

      console.log('\n✅ All tests completed successfully!');

    } catch (error) {
      console.error('❌ Test failed:', error.message);
    }
  }

  async disconnect() {
    if (this.client && this.transport) {
      await this.client.close();
      console.log('Disconnected from MCP server');
    }
  }
}

// Usage
async function main() {
  const serverPath = process.argv[2];
  
  if (!serverPath) {
    console.log('Usage: node mcp-test-client.js <path-to-mcp-server>');
    console.log('Example: node mcp-test-client.js D:\\AgenticHost\\http-server.js');
    process.exit(1);
  }

  const testClient = new MCPTestClient();

  try {
    await testClient.connect(serverPath);
    await testClient.runTests();
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await testClient.disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { MCPTestClient };