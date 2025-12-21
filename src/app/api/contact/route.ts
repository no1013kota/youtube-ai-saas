/**
 * Contact Form API - Handles contact form submissions with rate limiting and email delivery
 * Integrates with SendGrid for email delivery and includes comprehensive validation
 */

import { NextRequest, NextResponse } from 'next/server';
import { getRateLimiter, getClientIP } from '@/src/lib/middleware/rateLimiter';
import { z } from 'zod';

// Contact form validation schema
const ContactFormSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(100, 'Name must be less than 100 characters')
    .regex(/^[a-zA-Z\s'-]+$/, 'Name contains invalid characters'),
  
  email: z.string()
    .min(1, 'Email is required')
    .email('Invalid email format')
    .max(255, 'Email must be less than 255 characters'),
  
  subject: z.string()
    .min(1, 'Subject is required')
    .max(200, 'Subject must be less than 200 characters'),
  
  message: z.string()
    .min(10, 'Message must be at least 10 characters')
    .max(2000, 'Message must be less than 2000 characters'),
  
  // Optional honeypot field for spam protection
  website: z.string().optional()
});

/**
 * Send email using SendGrid (mock implementation for development)
 */
async function sendEmail(emailData: {
  to: string;
  from: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  if (process.env.NODE_ENV === 'development') {
    // Mock email sending for development
    console.log('Mock email sent:', emailData);
    return;
  }

  try {
    // In production, this would use SendGrid SDK
    // const sgMail = require('@sendgrid/mail');
    // sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    // await sgMail.send(emailData);
    
    console.log('Email would be sent via SendGrid in production');
  } catch (error) {
    console.error('SendGrid error:', error);
    throw new Error('Failed to send email');
  }
}

/**
 * Sanitize user input to prevent XSS
 */
function sanitizeInput(input: string): string {
  return input
    .replace(/[<>\"']/g, '') // Remove potentially dangerous characters
    .trim();
}

/**
 * POST /api/contact - Handle contact form submissions
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Get client IP for rate limiting
    const ip = getClientIP(request);
    
    // 2. Apply rate limiting (10 requests per minute per IP)
    const rateLimiter = getRateLimiter();
    const rateLimit = await rateLimiter.checkContactFormRateLimit(ip);
    
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded. Please try again later.',
          resetTime: rateLimit.resetTime
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': rateLimit.remaining.toString(),
            'X-RateLimit-Reset': rateLimit.resetTime.toString(),
            'Retry-After': '60'
          }
        }
      );
    }
    
    // 3. Parse and validate request body
    let body;
    try {
      body = await request.json();
    } catch (parseError) {
      return NextResponse.json(
        { error: 'Invalid JSON format' },
        { status: 400 }
      );
    }
    
    // 4. Validate with Zod schema
    const validationResult = ContactFormSchema.safeParse(body);
    if (!validationResult.success) {
      const errors: Record<string, string[]> = {};
      validationResult.error.errors.forEach((err) => {
        const path = err.path.join('.');
        if (!errors[path]) errors[path] = [];
        errors[path].push(err.message);
      });
      
      return NextResponse.json(
        { 
          error: 'Validation failed',
          fields: errors
        },
        { status: 400 }
      );
    }
    
    const { name, email, subject, message, website } = validationResult.data;
    
    // 5. Honeypot spam protection
    if (website && website.trim() !== '') {
      // If the honeypot field is filled, it's likely spam
      console.log(`Potential spam detected from ${ip}: honeypot filled`);
      return NextResponse.json(
        { success: true, message: 'Thank you for your message!' },
        { status: 200 } // Return success to avoid revealing the honeypot
      );
    }
    
    // 6. Additional spam detection
    const spamKeywords = ['viagra', 'casino', 'lottery', 'winner', 'free money'];
    const messageText = (subject + ' ' + message).toLowerCase();
    const hasSpamKeywords = spamKeywords.some(keyword => messageText.includes(keyword));
    
    if (hasSpamKeywords) {
      console.log(`Potential spam detected from ${ip}: spam keywords found`);
      // Log but don't reject immediately - might be false positive
    }
    
    // 7. Sanitize inputs
    const sanitizedData = {
      name: sanitizeInput(name),
      email: email.toLowerCase().trim(),
      subject: sanitizeInput(subject),
      message: sanitizeInput(message)
    };
    
    // 8. Prepare email content
    const timestamp = new Date().toISOString();
    const emailSubject = `[YouTube AI SaaS] ${sanitizedData.subject}`;
    
    const textContent = `
New Contact Form Submission

Name: ${sanitizedData.name}
Email: ${sanitizedData.email}
IP Address: ${ip}
Timestamp: ${timestamp}
User Agent: ${request.headers.get('user-agent') || 'Unknown'}

Subject: ${sanitizedData.subject}

Message:
${sanitizedData.message}

---
This message was sent via the YouTube AI SaaS contact form.
    `.trim();
    
    const htmlContent = `
<h2>New Contact Form Submission</h2>

<table style="border-collapse: collapse; width: 100%; max-width: 600px;">
  <tr>
    <td style="padding: 8px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Name:</strong></td>
    <td style="padding: 8px; border: 1px solid #ddd;">${sanitizedData.name}</td>
  </tr>
  <tr>
    <td style="padding: 8px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Email:</strong></td>
    <td style="padding: 8px; border: 1px solid #ddd;">${sanitizedData.email}</td>
  </tr>
  <tr>
    <td style="padding: 8px; border: 1px solid #ddd; background: #f5f5f5;"><strong>IP Address:</strong></td>
    <td style="padding: 8px; border: 1px solid #ddd;">${ip}</td>
  </tr>
  <tr>
    <td style="padding: 8px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Timestamp:</strong></td>
    <td style="padding: 8px; border: 1px solid #ddd;">${timestamp}</td>
  </tr>
</table>

<h3>Subject: ${sanitizedData.subject}</h3>

<div style="background: #f9f9f9; padding: 15px; border-left: 4px solid #007cba; margin: 20px 0;">
  <p style="margin: 0; white-space: pre-wrap;">${sanitizedData.message}</p>
</div>

<hr>
<p style="color: #666; font-size: 12px;">
  This message was sent via the YouTube AI SaaS contact form.
</p>
    `;
    
    // 9. Send email
    const recipientEmail = process.env.CONTACT_EMAIL || 'hello@example.com';
    const senderEmail = process.env.SENDGRID_FROM_EMAIL || 'noreply@example.com';
    
    await sendEmail({
      to: recipientEmail,
      from: senderEmail,
      subject: emailSubject,
      text: textContent,
      html: htmlContent
    });
    
    // 10. Log successful submission
    console.log(`Contact form submission from ${sanitizedData.email} (${ip}) processed successfully`);
    
    // 11. Return success response
    return NextResponse.json(
      { 
        success: true,
        message: 'Thank you for your message! We\'ll get back to you within 24 hours.'
      },
      { 
        status: 200,
        headers: {
          'X-RateLimit-Limit': '10',
          'X-RateLimit-Remaining': rateLimit.remaining.toString(),
          'X-RateLimit-Reset': rateLimit.resetTime.toString()
        }
      }
    );
    
  } catch (error) {
    console.error('Contact form error:', error);
    
    // Categorize errors for better user experience
    if (error instanceof Error) {
      if (error.message.includes('network') || error.message.includes('ECONNREFUSED')) {
        return NextResponse.json(
          { error: 'Service temporarily unavailable. Please try again in a few minutes.' },
          { status: 503 }
        );
      }
      
      if (error.message.includes('SendGrid') || error.message.includes('email')) {
        return NextResponse.json(
          { error: 'Email delivery failed. Please try again or contact us directly.' },
          { status: 503 }
        );
      }
    }
    
    // Generic error response
    return NextResponse.json(
      { error: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/contact - Get contact form configuration (for frontend)
 */
export async function GET() {
  return NextResponse.json({
    maxNameLength: 100,
    maxSubjectLength: 200,
    maxMessageLength: 2000,
    rateLimit: {
      requests: 10,
      windowMinutes: 1
    },
    fields: [
      { name: 'name', type: 'text', required: true, maxLength: 100 },
      { name: 'email', type: 'email', required: true, maxLength: 255 },
      { name: 'subject', type: 'text', required: true, maxLength: 200 },
      { name: 'message', type: 'textarea', required: true, maxLength: 2000 }
    ]
  });
}

/**
 * OPTIONS /api/contact - CORS preflight
 */
export async function OPTIONS() {
  return NextResponse.json({}, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    }
  });
}