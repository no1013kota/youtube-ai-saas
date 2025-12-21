/**
 * Tests for API error handling and response formatting
 */

import { 
  formatErrorResponse, 
  formatValidationError, 
  formatProRequiredError,
  formatNotFoundError,
  handleApiError
} from '@/lib/api/responseFormatter';
import { ERROR_CODES, HTTP_STATUS } from '@/lib/types/api';

describe('API Error Handling', () => {
  describe('Error response formatting', () => {
    it('should format validation errors correctly', () => {
      const validationErrors = {
        'limit': ['must be between 1 and 100'],
        'sort': ['must be one of: subscriber_count, view_count, video_count, published_at']
      };
      
      const response = formatValidationError(validationErrors);
      const body = JSON.parse(response.body as string);
      
      expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
      expect(body.error.code).toBe(ERROR_CODES.VALIDATION_FAILED);
      expect(body.error.details.validation_errors).toEqual(validationErrors);
    });

    it('should format Pro required errors correctly', () => {
      const feature = 'country_filter';
      const response = formatProRequiredError(feature);
      const body = JSON.parse(response.body as string);
      
      expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
      expect(body.error.code).toBe(ERROR_CODES.PRO_REQUIRED);
      expect(body.error.message).toContain('Pro subscription required');
      expect(body.error.details.required_feature).toBe(feature);
    });

    it('should format not found errors correctly', () => {
      const channelId = 'UC_nonexistent';
      const response = formatNotFoundError('channel', channelId);
      const body = JSON.parse(response.body as string);
      
      expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
      expect(body.error.code).toBe(ERROR_CODES.CHANNEL_NOT_FOUND);
      expect(body.error.details.channel_id).toBe(channelId);
    });

    it('should handle generic errors gracefully', () => {
      const error = new Error('Something went wrong');
      const response = handleApiError(error);
      const body = JSON.parse(response.body as string);
      
      expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
      expect(body.error.code).toBe(ERROR_CODES.INTERNAL_ERROR);
      expect(body.error.message).toBe('Internal server error');
    });

    it('should handle cursor-related errors', () => {
      const error = new Error('Invalid cursor format');
      const response = handleApiError(error);
      const body = JSON.parse(response.body as string);
      
      expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
      expect(body.error.code).toBe(ERROR_CODES.INVALID_CURSOR);
    });
  });

  describe('HTTP status codes', () => {
    it('should use correct status codes', () => {
      expect(HTTP_STATUS.OK).toBe(200);
      expect(HTTP_STATUS.BAD_REQUEST).toBe(400);
      expect(HTTP_STATUS.UNAUTHORIZED).toBe(401);
      expect(HTTP_STATUS.FORBIDDEN).toBe(403);
      expect(HTTP_STATUS.NOT_FOUND).toBe(404);
      expect(HTTP_STATUS.INTERNAL_SERVER_ERROR).toBe(500);
    });
  });

  describe('Error code constants', () => {
    it('should have consistent error codes', () => {
      expect(ERROR_CODES.VALIDATION_FAILED).toBe('VALIDATION_FAILED');
      expect(ERROR_CODES.PRO_REQUIRED).toBe('PRO_REQUIRED');
      expect(ERROR_CODES.CHANNEL_NOT_FOUND).toBe('CHANNEL_NOT_FOUND');
      expect(ERROR_CODES.VIDEO_NOT_FOUND).toBe('VIDEO_NOT_FOUND');
      expect(ERROR_CODES.INTERNAL_ERROR).toBe('INTERNAL_ERROR');
      expect(ERROR_CODES.INVALID_CURSOR).toBe('INVALID_CURSOR');
    });
  });
});