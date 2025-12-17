/**
 * Mock YouTube API responses for testing
 */

// Mock API response types
export interface MockYouTubeChannel {
  id: string;
  snippet: {
    title: string;
    description: string;
    customUrl?: string;
    publishedAt: string;
    thumbnails: {
      default: { url: string };
      medium: { url: string };
      high: { url: string };
    };
  };
  statistics: {
    viewCount: string;
    subscriberCount: string;
    videoCount: string;
  };
  contentDetails: {
    relatedPlaylists: {
      uploads: string;
    };
  };
}

export interface MockYouTubeVideo {
  id: string;
  snippet: {
    title: string;
    description: string;
    channelId: string;
    publishedAt: string;
    thumbnails: {
      default: { url: string };
      medium: { url: string };
      high: { url: string };
    };
    tags?: string[];
  };
  statistics: {
    viewCount: string;
    likeCount: string;
    commentCount: string;
  };
  contentDetails: {
    duration: string;
  };
}

export interface MockYouTubePlaylistItem {
  id: string;
  snippet: {
    playlistId: string;
    title: string;
    description: string;
    publishedAt: string;
    resourceId: {
      kind: string;
      videoId: string;
    };
  };
}

// Mock successful responses
export const mockChannelsByHandleResponse = {
  kind: 'youtube#channelListResponse',
  etag: 'mock-etag',
  pageInfo: {
    totalResults: 1,
    resultsPerPage: 1,
  },
  items: [
    {
      id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      snippet: {
        title: 'Google for Developers',
        description: 'Subscribe to our YouTube channel for updates on the latest developer tools, resources, and events!',
        customUrl: '@GoogleforDevelopers',
        publishedAt: '2007-05-23T00:34:43Z',
        thumbnails: {
          default: { url: 'https://yt3.ggpht.com/ytc/default.jpg' },
          medium: { url: 'https://yt3.ggpht.com/ytc/medium.jpg' },
          high: { url: 'https://yt3.ggpht.com/ytc/high.jpg' },
        },
      },
      statistics: {
        viewCount: '238429619',
        subscriberCount: '2340000',
        videoCount: '3895',
      },
      contentDetails: {
        relatedPlaylists: {
          uploads: 'UU_x5XG1OV2P6uZZ5FSM9Ttw',
        },
      },
    },
  ] as MockYouTubeChannel[],
};

export const mockChannelStatsBulkResponse = {
  kind: 'youtube#channelListResponse',
  etag: 'mock-etag',
  pageInfo: {
    totalResults: 3,
    resultsPerPage: 50,
  },
  items: [
    {
      id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      snippet: {
        title: 'Google for Developers',
        description: 'Subscribe to our YouTube channel for updates on the latest developer tools, resources, and events!',
        publishedAt: '2007-05-23T00:34:43Z',
        thumbnails: {
          default: { url: 'https://yt3.ggpht.com/ytc/default.jpg' },
          medium: { url: 'https://yt3.ggpht.com/ytc/medium.jpg' },
          high: { url: 'https://yt3.ggpht.com/ytc/high.jpg' },
        },
      },
      statistics: {
        viewCount: '238429619',
        subscriberCount: '2340000',
        videoCount: '3895',
      },
      contentDetails: {
        relatedPlaylists: {
          uploads: 'UU_x5XG1OV2P6uZZ5FSM9Ttw',
        },
      },
    },
    {
      id: 'UCvjgXvBlbQiydffZU7m1_aw',
      snippet: {
        title: 'The Coding Train',
        description: 'All aboard! The Coding Train is on its way with creative coding video tutorials on subjects ranging from the basics of programming languages like JavaScript to algorithmic art, machine learning, simulation, generative poetry, and more.',
        publishedAt: '2006-07-11T22:01:05Z',
        thumbnails: {
          default: { url: 'https://yt3.ggpht.com/ytc/coding-train-default.jpg' },
          medium: { url: 'https://yt3.ggpht.com/ytc/coding-train-medium.jpg' },
          high: { url: 'https://yt3.ggpht.com/ytc/coding-train-high.jpg' },
        },
      },
      statistics: {
        viewCount: '42789123',
        subscriberCount: '1560000',
        videoCount: '2104',
      },
      contentDetails: {
        relatedPlaylists: {
          uploads: 'UUvjgXvBlbQiydffZU7m1_aw',
        },
      },
    },
    {
      id: 'UC8butISFwT-Wl7EV0hUK0BQ',
      snippet: {
        title: 'freeCodeCamp.org',
        description: 'Learn to code for free.',
        publishedAt: '2014-12-18T18:45:41Z',
        thumbnails: {
          default: { url: 'https://yt3.ggpht.com/ytc/fcc-default.jpg' },
          medium: { url: 'https://yt3.ggpht.com/ytc/fcc-medium.jpg' },
          high: { url: 'https://yt3.ggpht.com/ytc/fcc-high.jpg' },
        },
      },
      statistics: {
        viewCount: '156789456',
        subscriberCount: '7890000',
        videoCount: '1234',
      },
      contentDetails: {
        relatedPlaylists: {
          uploads: 'UU8butISFwT-Wl7EV0hUK0BQ',
        },
      },
    },
  ] as MockYouTubeChannel[],
};

export const mockPlaylistItemsResponse = {
  kind: 'youtube#playlistItemListResponse',
  etag: 'mock-etag',
  nextPageToken: 'CAUQAA',
  pageInfo: {
    totalResults: 3895,
    resultsPerPage: 50,
  },
  items: [
    {
      id: 'UU_x5XG1OV2P6uZZ5FSM9TtwQqVlJi-4N',
      snippet: {
        playlistId: 'UU_x5XG1OV2P6uZZ5FSM9Ttw',
        title: 'Google I/O 2024 Keynote',
        description: 'Join us for the Google I/O 2024 keynote...',
        publishedAt: '2024-05-14T17:00:00Z',
        resourceId: {
          kind: 'youtube#video',
          videoId: 'XEzRZ35urlk',
        },
      },
    },
    {
      id: 'UU_x5XG1OV2P6uZZ5FSM9TtwRrTlKm-5O',
      snippet: {
        playlistId: 'UU_x5XG1OV2P6uZZ5FSM9Ttw',
        title: 'Building Better Web Apps with Angular',
        description: 'Learn the latest Angular features and best practices...',
        publishedAt: '2024-05-13T15:30:00Z',
        resourceId: {
          kind: 'youtube#video',
          videoId: 'Kj5QdB8-8Xc',
        },
      },
    },
    {
      id: 'UU_x5XG1OV2P6uZZ5FSM9TtwSsJkLn-6P',
      snippet: {
        playlistId: 'UU_x5XG1OV2P6uZZ5FSM9Ttw',
        title: 'Chrome DevTools New Features',
        description: 'Discover the latest Chrome DevTools features...',
        publishedAt: '2024-05-12T12:00:00Z',
        resourceId: {
          kind: 'youtube#video',
          videoId: 'nDVpBaC8-0Q',
        },
      },
    },
  ] as MockYouTubePlaylistItem[],
};

export const mockVideosBulkResponse = {
  kind: 'youtube#videoListResponse',
  etag: 'mock-etag',
  pageInfo: {
    totalResults: 3,
    resultsPerPage: 50,
  },
  items: [
    {
      id: 'XEzRZ35urlk',
      snippet: {
        title: 'Google I/O 2024 Keynote',
        description: 'Join us for the Google I/O 2024 keynote where we will showcase the latest innovations in AI, Android, Chrome, and more.',
        channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
        publishedAt: '2024-05-14T17:00:00Z',
        thumbnails: {
          default: { url: 'https://i.ytimg.com/vi/XEzRZ35urlk/default.jpg' },
          medium: { url: 'https://i.ytimg.com/vi/XEzRZ35urlk/mqdefault.jpg' },
          high: { url: 'https://i.ytimg.com/vi/XEzRZ35urlk/hqdefault.jpg' },
        },
        tags: ['Google I/O', 'AI', 'Android', 'Chrome', 'Keynote'],
      },
      statistics: {
        viewCount: '1456789',
        likeCount: '45123',
        commentCount: '5678',
      },
      contentDetails: {
        duration: 'PT1H52M30S',
      },
    },
    {
      id: 'Kj5QdB8-8Xc',
      snippet: {
        title: 'Building Better Web Apps with Angular',
        description: 'Learn the latest Angular features and best practices for building modern web applications.',
        channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
        publishedAt: '2024-05-13T15:30:00Z',
        thumbnails: {
          default: { url: 'https://i.ytimg.com/vi/Kj5QdB8-8Xc/default.jpg' },
          medium: { url: 'https://i.ytimg.com/vi/Kj5QdB8-8Xc/mqdefault.jpg' },
          high: { url: 'https://i.ytimg.com/vi/Kj5QdB8-8Xc/hqdefault.jpg' },
        },
        tags: ['Angular', 'Web Development', 'JavaScript', 'Frontend'],
      },
      statistics: {
        viewCount: '89456',
        likeCount: '3421',
        commentCount: '234',
      },
      contentDetails: {
        duration: 'PT45M12S',
      },
    },
    {
      id: 'nDVpBaC8-0Q',
      snippet: {
        title: 'Chrome DevTools New Features',
        description: 'Discover the latest Chrome DevTools features to improve your debugging and development workflow.',
        channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
        publishedAt: '2024-05-12T12:00:00Z',
        thumbnails: {
          default: { url: 'https://i.ytimg.com/vi/nDVpBaC8-0Q/default.jpg' },
          medium: { url: 'https://i.ytimg.com/vi/nDVpBaC8-0Q/mqdefault.jpg' },
          high: { url: 'https://i.ytimg.com/vi/nDVpBaC8-0Q/hqdefault.jpg' },
        },
        tags: ['Chrome DevTools', 'Debugging', 'Web Development', 'Performance'],
      },
      statistics: {
        viewCount: '67890',
        likeCount: '2345',
        commentCount: '123',
      },
      contentDetails: {
        duration: 'PT23M45S',
      },
    },
  ] as MockYouTubeVideo[],
};

// Error response mocks
export const mockApiErrorResponse = {
  error: {
    code: 403,
    message: 'The request cannot be completed because you have exceeded your quota.',
    errors: [
      {
        message: 'The request cannot be completed because you have exceeded your quota.',
        domain: 'youtube.quota',
        reason: 'quotaExceeded',
      },
    ],
  },
};

export const mockNotFoundErrorResponse = {
  error: {
    code: 404,
    message: 'The resource was not found.',
    errors: [
      {
        message: 'The resource was not found.',
        domain: 'global',
        reason: 'notFound',
      },
    ],
  },
};

export const mockAuthErrorResponse = {
  error: {
    code: 401,
    message: 'Invalid Credentials',
    errors: [
      {
        message: 'Invalid Credentials',
        domain: 'global',
        reason: 'authError',
      },
    ],
  },
};

export const mockNetworkErrorResponse = {
  error: {
    code: 500,
    message: 'Internal Server Error',
    errors: [
      {
        message: 'Backend Error',
        domain: 'global',
        reason: 'backendError',
      },
    ],
  },
};

// Empty response mocks
export const mockEmptyChannelResponse = {
  kind: 'youtube#channelListResponse',
  etag: 'mock-etag',
  pageInfo: {
    totalResults: 0,
    resultsPerPage: 0,
  },
  items: [],
};

export const mockEmptyPlaylistResponse = {
  kind: 'youtube#playlistItemListResponse',
  etag: 'mock-etag',
  pageInfo: {
    totalResults: 0,
    resultsPerPage: 0,
  },
  items: [],
};

export const mockEmptyVideosResponse = {
  kind: 'youtube#videoListResponse',
  etag: 'mock-etag',
  pageInfo: {
    totalResults: 0,
    resultsPerPage: 0,
  },
  items: [],
};

// Mock fetch implementation for testing
export const createMockFetch = (responses: Record<string, any>) => {
  return jest.fn().mockImplementation((url: string, options?: any) => {
    const urlString = typeof url === 'string' ? url : url.toString();
    
    // Handle different endpoints based on URL patterns
    for (const [pattern, response] of Object.entries(responses)) {
      if (urlString.includes(pattern)) {
        if (response instanceof Error) {
          return Promise.reject(response);
        }
        return Promise.resolve({
          ok: response.error ? false : true,
          status: response.error ? response.error.code : 200,
          json: () => Promise.resolve(response),
        });
      }
    }

    // Default error response
    return Promise.resolve({
      ok: false,
      status: 404,
      json: () => Promise.resolve(mockNotFoundErrorResponse),
    });
  });
};

// Utility functions for testing
export const createMockYouTubeApiKey = () => 'mock-youtube-api-key-123';

export const createMockChannelIds = (count: number = 3) => {
  return Array.from({ length: count }, (_, i) => `UC_mockChannelId${i + 1}`);
};

export const createMockVideoIds = (count: number = 3) => {
  return Array.from({ length: count }, (_, i) => `mockVideoId${i + 1}`);
};

// Export types for external use
export type MockFetch = ReturnType<typeof createMockFetch>;