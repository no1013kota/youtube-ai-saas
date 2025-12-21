import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useSession } from 'next-auth/react';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';
import { useFavorites } from '@/lib/hooks/useFavorites';

// Mock dependencies
jest.mock('next-auth/react');
jest.mock('@/lib/hooks/useFavorites');

const mockUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockUseFavorites = useFavorites as jest.MockedFunction<typeof useFavorites>;

describe('FavoriteButton', () => {
  const mockAddFavorite = jest.fn();
  const mockRemoveFavorite = jest.fn();
  const mockIsFavorited = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockUseFavorites.mockReturnValue({
      favorites: [],
      favoriteChannelIds: new Set(),
      isLoading: false,
      error: null,
      addFavorite: mockAddFavorite,
      removeFavorite: mockRemoveFavorite,
      isFavorited: mockIsFavorited,
      refetch: jest.fn(),
    });
  });

  it('should show loading skeleton when session is loading', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'loading'
    });

    render(<FavoriteButton channelId="channel-1" />);

    const skeleton = screen.getByRole('generic');
    expect(skeleton).toHaveClass('animate-pulse');
  });

  it('should not render when user is not authenticated', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'unauthenticated'
    });

    const { container } = render(<FavoriteButton channelId="channel-1" />);
    expect(container.firstChild).toBeNull();
  });

  it('should render unfavorited heart button', () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);

    render(<FavoriteButton channelId="channel-1" />);

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Add to favorites');
    
    const heartIcon = button.querySelector('svg');
    expect(heartIcon).not.toHaveClass('text-red-500', 'fill-current');
  });

  it('should render favorited heart button', () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(true);

    render(<FavoriteButton channelId="channel-1" />);

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Remove from favorites');
    
    const heartIcon = button.querySelector('svg');
    expect(heartIcon).toHaveClass('text-red-500', 'fill-current');
  });

  it('should call addFavorite when clicking unfavorited button', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);
    mockAddFavorite.mockResolvedValue(undefined);

    const onToggle = jest.fn();
    render(<FavoriteButton channelId="channel-1" onToggle={onToggle} />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockAddFavorite).toHaveBeenCalledWith('channel-1');
      expect(onToggle).toHaveBeenCalledWith('channel-1', true);
    });
  });

  it('should call removeFavorite when clicking favorited button', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(true);
    mockRemoveFavorite.mockResolvedValue(undefined);

    const onToggle = jest.fn();
    render(<FavoriteButton channelId="channel-1" onToggle={onToggle} />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockRemoveFavorite).toHaveBeenCalledWith('channel-1');
      expect(onToggle).toHaveBeenCalledWith('channel-1', false);
    });
  });

  it('should show loading state during API call', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);
    
    // Mock addFavorite to return a pending promise
    let resolveFavorite: () => void;
    const pendingPromise = new Promise<void>(resolve => {
      resolveFavorite = resolve;
    });
    mockAddFavorite.mockReturnValue(pendingPromise);

    render(<FavoriteButton channelId="channel-1" />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    // Should show loading state
    expect(button).toHaveClass('cursor-not-allowed', 'opacity-50');
    expect(screen.getByRole('generic', { name: /loading/i })).toBeInTheDocument();

    // Resolve the promise and wait for loading to finish
    resolveFavorite!();
    await waitFor(() => {
      expect(button).not.toHaveClass('cursor-not-allowed', 'opacity-50');
    });
  });

  it('should show error message when API call fails', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);
    mockAddFavorite.mockRejectedValue(new Error('Network error'));

    render(<FavoriteButton channelId="channel-1" />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });

    // Should be able to dismiss error
    const dismissButton = screen.getByText('×');
    fireEvent.click(dismissButton);

    await waitFor(() => {
      expect(screen.queryByText('Network error')).not.toBeInTheDocument();
    });
  });

  it('should prevent multiple clicks during loading', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);
    
    let resolveFavorite: () => void;
    const pendingPromise = new Promise<void>(resolve => {
      resolveFavorite = resolve;
    });
    mockAddFavorite.mockReturnValue(pendingPromise);

    render(<FavoriteButton channelId="channel-1" />);

    const button = screen.getByRole('button');
    
    // Click multiple times
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);

    // Should only call addFavorite once
    expect(mockAddFavorite).toHaveBeenCalledTimes(1);

    // Resolve the promise
    resolveFavorite!();
    await waitFor(() => {
      expect(button).not.toHaveClass('cursor-not-allowed');
    });
  });

  it('should show tooltip on hover', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);

    render(<FavoriteButton channelId="channel-1" />);

    const button = screen.getByRole('button');
    fireEvent.mouseEnter(button);

    // Tooltip should appear (CSS handles visibility)
    const tooltip = screen.getByText('Add to favorites');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveClass('group-hover:opacity-100');
  });

  it('should apply custom className', () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'user-1' } },
      status: 'authenticated'
    });
    mockIsFavorited.mockReturnValue(false);

    render(<FavoriteButton channelId="channel-1" className="custom-class" />);

    const button = screen.getByRole('button');
    expect(button).toHaveClass('custom-class');
  });
});