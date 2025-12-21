/**
 * Secrets Auditor - Security audit utilities for secret management
 * Scans code and environment for potential secret leaks and security issues
 */

import fs from 'fs';
import path from 'path';

export interface SecretFinding {
  file: string;
  line: number;
  type: string;
  severity: 'high' | 'medium' | 'low';
  description: string;
  snippet: string;
  suggestion: string;
}

export interface EnvironmentAuditResult {
  status: 'passed' | 'warning' | 'failed';
  message: string;
  missing: string[];
  insecure: string[];
  recommendations: string[];
}

export class SecretsAuditor {
  // Patterns for detecting various types of secrets
  private static secretPatterns = [
    {
      name: 'API Key',
      pattern: /(?:api[_-]?key|apikey)[_\s]*[=:][_\s]*["']?([a-zA-Z0-9_-]{16,})["']?/gi,
      severity: 'high' as const,
      suggestion: 'Move API key to environment variable'
    },
    {
      name: 'Secret Key',
      pattern: /(?:secret[_-]?key|secretkey)[_\s]*[=:][_\s]*["']?([a-zA-Z0-9_-]{16,})["']?/gi,
      severity: 'high' as const,
      suggestion: 'Move secret key to environment variable'
    },
    {
      name: 'Password',
      pattern: /(?:password|pwd|pass)[_\s]*[=:][_\s]*["']?([a-zA-Z0-9!@#$%^&*()_+-=]{8,})["']?/gi,
      severity: 'high' as const,
      suggestion: 'Never hardcode passwords, use environment variables'
    },
    {
      name: 'Bearer Token',
      pattern: /bearer\s+([a-zA-Z0-9_-]{16,})/gi,
      severity: 'high' as const,
      suggestion: 'Remove bearer token from code'
    },
    {
      name: 'OpenAI API Key',
      pattern: /sk-[a-zA-Z0-9]{32,}/gi,
      severity: 'high' as const,
      suggestion: 'Move OpenAI API key to environment variable'
    },
    {
      name: 'Google OAuth Token',
      pattern: /ya29\.[a-zA-Z0-9_-]+/gi,
      severity: 'high' as const,
      suggestion: 'Remove Google OAuth token from code'
    },
    {
      name: 'JWT Token',
      pattern: /eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*/gi,
      severity: 'medium' as const,
      suggestion: 'Remove JWT token from code'
    },
    {
      name: 'Database URL',
      pattern: /(?:database[_-]?url|db[_-]?url)[_\s]*[=:][_\s]*["']?((?:postgres|mysql|mongodb):\/\/[^"'\s]+)["']?/gi,
      severity: 'high' as const,
      suggestion: 'Move database URL to environment variable'
    },
    {
      name: 'AWS Access Key',
      pattern: /AKIA[0-9A-Z]{16}/gi,
      severity: 'high' as const,
      suggestion: 'Remove AWS access key from code'
    },
    {
      name: 'Private Key',
      pattern: /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----/gi,
      severity: 'high' as const,
      suggestion: 'Remove private key from code, use secure key management'
    },
    {
      name: 'Slack Token',
      pattern: /xox[baprs]-[a-zA-Z0-9-]+/gi,
      severity: 'high' as const,
      suggestion: 'Remove Slack token from code'
    },
    {
      name: 'Stripe Key',
      pattern: /(?:sk|pk)_(?:test|live)_[a-zA-Z0-9]{24,}/gi,
      severity: 'high' as const,
      suggestion: 'Move Stripe key to environment variable'
    },
    {
      name: 'Generic Token',
      pattern: /(?:token|auth)[_\s]*[=:][_\s]*["']?([a-zA-Z0-9_-]{20,})["']?/gi,
      severity: 'medium' as const,
      suggestion: 'Review token usage and move to environment variable if sensitive'
    }
  ];

  /**
   * Scan code content for potential secrets
   */
  static auditCodeForSecrets(content: string, filePath?: string): SecretFinding[] {
    const findings: SecretFinding[] = [];
    const lines = content.split('\n');

    this.secretPatterns.forEach(pattern => {
      const regex = new RegExp(pattern.pattern, 'gi');
      let match;

      while ((match = regex.exec(content)) !== null) {
        // Find the line number
        const beforeMatch = content.substring(0, match.index);
        const lineNumber = beforeMatch.split('\n').length;
        const line = lines[lineNumber - 1];

        // Skip if it's in a comment that mentions it's an example
        if (line.includes('example') || line.includes('placeholder') || line.includes('TODO')) {
          continue;
        }

        // Skip if it's clearly a placeholder value
        const matchedValue = match[1] || match[0];
        if (this.isPlaceholderValue(matchedValue)) {
          continue;
        }

        findings.push({
          file: filePath || 'unknown',
          line: lineNumber,
          type: pattern.name,
          severity: pattern.severity,
          description: `Potential ${pattern.name.toLowerCase()} found`,
          snippet: line.trim(),
          suggestion: pattern.suggestion
        });
      }
    });

    return findings;
  }

  /**
   * Audit a directory for secret leaks
   */
  static async auditDirectory(dirPath: string, options: {
    recursive?: boolean;
    extensions?: string[];
    excludeDirs?: string[];
  } = {}): Promise<SecretFinding[]> {
    const {
      recursive = true,
      extensions = ['.ts', '.js', '.tsx', '.jsx', '.json', '.env', '.yml', '.yaml'],
      excludeDirs = ['node_modules', '.git', 'dist', 'build', '.next']
    } = options;

    const findings: SecretFinding[] = [];

    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          if (recursive && !excludeDirs.includes(entry.name)) {
            const subFindings = await this.auditDirectory(fullPath, options);
            findings.push(...subFindings);
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (extensions.includes(ext) || entry.name.startsWith('.env')) {
            try {
              const content = fs.readFileSync(fullPath, 'utf-8');
              const fileFindings = this.auditCodeForSecrets(content, fullPath);
              findings.push(...fileFindings);
            } catch (error) {
              console.warn(`Could not read file ${fullPath}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.error(`Error auditing directory ${dirPath}:`, error);
    }

    return findings;
  }

  /**
   * Audit environment variables for security issues
   */
  static auditEnvironmentVariables(): EnvironmentAuditResult {
    const requiredSecureVars = [
      'NEXTAUTH_SECRET',
      'DATABASE_URL',
      'YOUTUBE_API_KEY'
    ];

    const optionalSecureVars = [
      'SENDGRID_API_KEY',
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'GOOGLE_CLOUD_PROJECT_ID'
    ];

    const missing: string[] = [];
    const insecure: string[] = [];
    const recommendations: string[] = [];

    // Check required variables
    requiredSecureVars.forEach(varName => {
      const value = process.env[varName];
      if (!value) {
        missing.push(varName);
      } else {
        // Check for insecure values
        if (this.isInsecureEnvValue(value)) {
          insecure.push(varName);
        }
      }
    });

    // Check optional variables if present
    optionalSecureVars.forEach(varName => {
      const value = process.env[varName];
      if (value && this.isInsecureEnvValue(value)) {
        insecure.push(varName);
      }
    });

    // Check for development/test values in production
    if (process.env.NODE_ENV === 'production') {
      Object.entries(process.env).forEach(([key, value]) => {
        if (value && this.isDevelopmentValue(value)) {
          insecure.push(key);
          recommendations.push(`${key} appears to contain a development/test value`);
        }
      });
    }

    // Generate recommendations
    if (missing.length > 0) {
      recommendations.push(`Set missing required environment variables: ${missing.join(', ')}`);
    }

    if (insecure.length > 0) {
      recommendations.push(`Update insecure environment variables: ${insecure.join(', ')}`);
    }

    // Additional recommendations
    if (!process.env.NEXTAUTH_URL && process.env.NODE_ENV === 'production') {
      recommendations.push('Set NEXTAUTH_URL for production deployment');
    }

    if (!process.env.LOG_LEVEL) {
      recommendations.push('Consider setting LOG_LEVEL for better log management');
    }

    // Determine status
    let status: 'passed' | 'warning' | 'failed';
    let message: string;

    if (missing.length > 0) {
      status = 'failed';
      message = `Missing ${missing.length} required environment variables`;
    } else if (insecure.length > 0) {
      status = 'warning';
      message = `Found ${insecure.length} environment variables with security concerns`;
    } else {
      status = 'passed';
      message = 'All required environment variables are properly configured';
    }

    return {
      status,
      message,
      missing,
      insecure,
      recommendations
    };
  }

  /**
   * Check if a value is a placeholder/example value
   */
  private static isPlaceholderValue(value: string): boolean {
    const placeholders = [
      'your_api_key_here',
      'replace_with_actual_key',
      'example_key',
      'test_key',
      'dummy_key',
      'placeholder',
      'changeme',
      'default',
      'xxx',
      '123456',
      'password',
      'secret'
    ];

    const normalizedValue = value.toLowerCase();
    return placeholders.some(placeholder => 
      normalizedValue.includes(placeholder) || normalizedValue === placeholder
    );
  }

  /**
   * Check if an environment variable value is insecure
   */
  private static isInsecureEnvValue(value: string): boolean {
    // Too short for a secure secret
    if (value.length < 16) {
      return true;
    }

    // Common insecure values
    const insecureValues = [
      'password',
      'secret',
      'changeme',
      'default',
      'admin',
      '123456',
      'test',
      'development'
    ];

    const normalizedValue = value.toLowerCase();
    return insecureValues.some(insecure => normalizedValue.includes(insecure));
  }

  /**
   * Check if a value appears to be for development/testing
   */
  private static isDevelopmentValue(value: string): boolean {
    const devIndicators = [
      'localhost',
      '127.0.0.1',
      'development',
      'test',
      'staging',
      'dev',
      'debug',
      'mock',
      'fake',
      'dummy'
    ];

    const normalizedValue = value.toLowerCase();
    return devIndicators.some(indicator => normalizedValue.includes(indicator));
  }

  /**
   * Generate a comprehensive security audit report
   */
  static async generateSecurityAuditReport(projectPath: string): Promise<{
    secretFindings: SecretFinding[];
    environmentAudit: EnvironmentAuditResult;
    summary: {
      highRiskIssues: number;
      mediumRiskIssues: number;
      lowRiskIssues: number;
      overallRisk: 'low' | 'medium' | 'high';
    };
    recommendations: string[];
  }> {
    const secretFindings = await this.auditDirectory(projectPath);
    const environmentAudit = this.auditEnvironmentVariables();

    const highRiskIssues = secretFindings.filter(f => f.severity === 'high').length;
    const mediumRiskIssues = secretFindings.filter(f => f.severity === 'medium').length;
    const lowRiskIssues = secretFindings.filter(f => f.severity === 'low').length;

    let overallRisk: 'low' | 'medium' | 'high';
    if (highRiskIssues > 0 || environmentAudit.status === 'failed') {
      overallRisk = 'high';
    } else if (mediumRiskIssues > 0 || environmentAudit.status === 'warning') {
      overallRisk = 'medium';
    } else {
      overallRisk = 'low';
    }

    const recommendations = [
      ...environmentAudit.recommendations,
      ...Array.from(new Set(secretFindings.map(f => f.suggestion)))
    ];

    // Add general security recommendations
    recommendations.push(
      'Regularly rotate API keys and secrets',
      'Use a secrets management service in production',
      'Enable security scanning in CI/CD pipeline',
      'Review and audit access permissions regularly'
    );

    return {
      secretFindings,
      environmentAudit,
      summary: {
        highRiskIssues,
        mediumRiskIssues,
        lowRiskIssues,
        overallRisk
      },
      recommendations: Array.from(new Set(recommendations))
    };
  }
}