/**
 * Password Validator - Security validation utilities for password management
 * Validates bcrypt hashes and password strength according to security standards
 */

import bcrypt from 'bcryptjs';

export interface PasswordValidationResult {
  isValid: boolean;
  score: number; // 0-100
  issues: string[];
  suggestions: string[];
}

export interface HashValidationResult {
  isValid: boolean;
  rounds: number;
  algorithm: string;
  issues: string[];
}

export class PasswordValidator {
  // Minimum bcrypt rounds for security (OWASP recommendation)
  private static readonly MIN_BCRYPT_ROUNDS = 10;
  
  // Current recommended bcrypt rounds
  private static readonly RECOMMENDED_BCRYPT_ROUNDS = 12;

  /**
   * Validate bcrypt hash format and security parameters
   */
  static validateBcryptHash(hash: string): HashValidationResult {
    const result: HashValidationResult = {
      isValid: false,
      rounds: 0,
      algorithm: 'unknown',
      issues: []
    };

    try {
      // Validate bcrypt hash format: $2a$, $2b$, $2x$, or $2y$
      const bcryptRegex = /^\$2[abxy]?\$(\d+)\$/;
      const match = hash.match(bcryptRegex);
      
      if (!match) {
        result.issues.push('Invalid bcrypt hash format');
        return result;
      }
      
      const rounds = parseInt(match[1]);
      result.rounds = rounds;
      
      // Determine algorithm variant
      const variant = hash.substring(1, 3);
      switch (variant) {
        case '2a':
          result.algorithm = 'bcrypt 2a';
          break;
        case '2b':
          result.algorithm = 'bcrypt 2b (recommended)';
          break;
        case '2x':
          result.algorithm = 'bcrypt 2x (broken, avoid)';
          result.issues.push('Using bcrypt 2x variant which has known vulnerabilities');
          break;
        case '2y':
          result.algorithm = 'bcrypt 2y (crypt_blowfish bug fix)';
          break;
        default:
          result.algorithm = `bcrypt ${variant}`;
      }
      
      // Validate minimum rounds
      if (rounds < this.MIN_BCRYPT_ROUNDS) {
        result.issues.push(`Insufficient bcrypt rounds: ${rounds} (minimum: ${this.MIN_BCRYPT_ROUNDS})`);
        return result;
      }
      
      // Warn about suboptimal rounds
      if (rounds < this.RECOMMENDED_BCRYPT_ROUNDS) {
        result.issues.push(`Bcrypt rounds below current recommendation: ${rounds} (recommended: ${this.RECOMMENDED_BCRYPT_ROUNDS})`);
      }
      
      // Check hash length (should be 60 characters)
      if (hash.length !== 60) {
        result.issues.push(`Invalid bcrypt hash length: ${hash.length} (expected: 60)`);
        return result;
      }
      
      result.isValid = result.issues.length === 0 || 
        (result.issues.length === 1 && result.issues[0].includes('recommendation'));
      
      return result;
      
    } catch (error) {
      result.issues.push(`Hash validation error: ${error.message}`);
      return result;
    }
  }

  /**
   * Validate password strength with comprehensive checks
   */
  static async validatePasswordStrength(password: string): Promise<PasswordValidationResult> {
    const result: PasswordValidationResult = {
      isValid: false,
      score: 0,
      issues: [],
      suggestions: []
    };

    let score = 0;

    // Length validation
    if (password.length < 8) {
      result.issues.push('Password must be at least 8 characters long');
    } else if (password.length >= 8) {
      score += 20;
    }

    if (password.length >= 12) {
      score += 10;
    }

    if (password.length >= 16) {
      score += 10;
    }

    // Character diversity checks
    const checks = [
      {
        regex: /[a-z]/,
        message: 'Password must contain lowercase letters',
        score: 15,
        suggestion: 'Add lowercase letters (a-z)'
      },
      {
        regex: /[A-Z]/,
        message: 'Password must contain uppercase letters',
        score: 15,
        suggestion: 'Add uppercase letters (A-Z)'
      },
      {
        regex: /\d/,
        message: 'Password must contain numbers',
        score: 15,
        suggestion: 'Add numbers (0-9)'
      },
      {
        regex: /[!@#$%^&*(),.?":{}|<>]/,
        message: 'Password must contain special characters',
        score: 15,
        suggestion: 'Add special characters (!@#$%^&*)'
      }
    ];

    checks.forEach(check => {
      if (check.regex.test(password)) {
        score += check.score;
      } else {
        result.issues.push(check.message);
        result.suggestions.push(check.suggestion);
      }
    });

    // Advanced pattern checks
    if (/(.)\1{2,}/.test(password)) {
      result.issues.push('Password contains repeated characters');
      score -= 10;
      result.suggestions.push('Avoid repeating the same character multiple times');
    }

    if (/123|abc|qwe|password|admin/i.test(password)) {
      result.issues.push('Password contains common patterns');
      score -= 15;
      result.suggestions.push('Avoid common patterns like "123", "abc", or "password"');
    }

    // Check against common passwords (basic list)
    const commonPasswords = [
      'password', '123456', '12345678', 'qwerty', 'abc123',
      'password123', 'admin', 'letmein', 'welcome', 'monkey'
    ];

    if (commonPasswords.includes(password.toLowerCase())) {
      result.issues.push('Password is too common');
      score -= 20;
      result.suggestions.push('Use a unique password that is not commonly used');
    }

    // Bonus points for good practices
    if (password.length >= 20) {
      score += 10;
    }

    if (/[^\w\s!@#$%^&*(),.?":{}|<>]/.test(password)) {
      // Contains unicode or other special characters
      score += 5;
    }

    // Ensure score is within bounds
    result.score = Math.max(0, Math.min(100, score));
    result.isValid = result.issues.length === 0 && result.score >= 70;

    // Add general suggestions if password is weak
    if (result.score < 70) {
      if (result.suggestions.length === 0) {
        result.suggestions.push(
          'Consider using a longer password with mixed characters',
          'Use a passphrase made of random words',
          'Consider using a password manager'
        );
      }
    }

    return result;
  }

  /**
   * Hash a password using bcrypt with secure defaults
   */
  static async hashPassword(password: string): Promise<string> {
    try {
      // Use current recommended rounds
      const saltRounds = this.RECOMMENDED_BCRYPT_ROUNDS;
      return await bcrypt.hash(password, saltRounds);
    } catch (error) {
      throw new Error(`Password hashing failed: ${error.message}`);
    }
  }

  /**
   * Verify a password against its hash
   */
  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      console.error('Password verification error:', error);
      return false;
    }
  }

  /**
   * Check if a password hash needs to be updated (more rounds)
   */
  static shouldUpdateHash(hash: string): boolean {
    const validation = this.validateBcryptHash(hash);
    return validation.rounds < this.RECOMMENDED_BCRYPT_ROUNDS;
  }

  /**
   * Generate a secure random password
   */
  static generateSecurePassword(length: number = 16): string {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
    
    const allChars = lowercase + uppercase + numbers + symbols;
    
    let password = '';
    
    // Ensure at least one character from each category
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];
    
    // Fill the rest randomly
    for (let i = 4; i < length; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)];
    }
    
    // Shuffle the password
    return password.split('').sort(() => 0.5 - Math.random()).join('');
  }

  /**
   * Calculate password entropy (bits)
   */
  static calculateEntropy(password: string): number {
    let charSpace = 0;
    
    if (/[a-z]/.test(password)) charSpace += 26;
    if (/[A-Z]/.test(password)) charSpace += 26;
    if (/[0-9]/.test(password)) charSpace += 10;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) charSpace += 32;
    if (/[^\w\s!@#$%^&*(),.?":{}|<>]/.test(password)) charSpace += 50; // Other special chars
    
    return password.length * Math.log2(charSpace);
  }

  /**
   * Comprehensive password audit for existing password hashes
   */
  static auditPasswordHashes(hashes: string[]): {
    total: number;
    secure: number;
    warnings: number;
    insecure: number;
    details: Array<{ hash: string; status: 'secure' | 'warning' | 'insecure'; issues: string[] }>;
  } {
    const audit = {
      total: hashes.length,
      secure: 0,
      warnings: 0,
      insecure: 0,
      details: [] as Array<{ hash: string; status: 'secure' | 'warning' | 'insecure'; issues: string[] }>
    };

    hashes.forEach(hash => {
      const validation = this.validateBcryptHash(hash);
      let status: 'secure' | 'warning' | 'insecure';

      if (!validation.isValid) {
        status = 'insecure';
        audit.insecure++;
      } else if (validation.rounds < this.RECOMMENDED_BCRYPT_ROUNDS) {
        status = 'warning';
        audit.warnings++;
      } else {
        status = 'secure';
        audit.secure++;
      }

      audit.details.push({
        hash: hash.substring(0, 20) + '...', // Truncate for security
        status,
        issues: validation.issues
      });
    });

    return audit;
  }
}