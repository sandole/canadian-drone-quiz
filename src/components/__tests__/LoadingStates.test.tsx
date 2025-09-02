import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  LoadingSpinner,
  QuizLoadingState,
  QuestionCardSkeleton,
  TopicSelectorSkeleton,
  APILoadingState,
  ButtonLoadingState,
  LoadingOverlay,
} from '../LoadingStates';

describe('LoadingStates Components', () => {
  describe('LoadingSpinner', () => {
    it('renders with default size', () => {
      const { container } = render(<LoadingSpinner />);
      const spinner = container.firstChild;
      expect(spinner).toHaveClass('h-8', 'w-8');
    });

    it('renders with custom size', () => {
      const { container } = render(<LoadingSpinner size="lg" />);
      const spinner = container.firstChild;
      expect(spinner).toHaveClass('h-12', 'w-12');
    });

    it('applies custom className', () => {
      const { container } = render(<LoadingSpinner className="custom-class" />);
      const spinner = container.firstChild;
      expect(spinner).toHaveClass('custom-class');
    });
  });

  describe('QuizLoadingState', () => {
    it('renders with default message', () => {
      render(<QuizLoadingState />);
      expect(screen.getByText('Loading Quiz')).toBeInTheDocument();
      expect(screen.getByText('Loading quiz...')).toBeInTheDocument();
    });

    it('renders with custom message', () => {
      render(<QuizLoadingState message="Preparing questions..." />);
      expect(screen.getByText('Preparing questions...')).toBeInTheDocument();
    });

    it('includes animated progress dots', () => {
      render(<QuizLoadingState />);
      const dots = screen.getAllByRole('generic').filter(el => 
        el.className.includes('animate-pulse') && el.className.includes('rounded-full')
      );
      expect(dots).toHaveLength(3);
    });
  });

  describe('QuestionCardSkeleton', () => {
    it('renders skeleton structure', () => {
      render(<QuestionCardSkeleton />);
      
      // Should have skeleton elements for header, question, and choices
      const skeletonElements = screen.getAllByRole('generic').filter(el =>
        el.className.includes('bg-gray-200')
      );
      expect(skeletonElements.length).toBeGreaterThan(0);
    });

    it('has animate-pulse class', () => {
      const { container } = render(<QuestionCardSkeleton />);
      expect(container.firstChild).toHaveClass('animate-pulse');
    });
  });

  describe('TopicSelectorSkeleton', () => {
    it('renders multiple topic skeletons', () => {
      render(<TopicSelectorSkeleton />);
      
      // Should render 6 topic card skeletons
      const skeletonCards = screen.getAllByRole('generic').filter(el =>
        el.className.includes('animate-pulse') && el.className.includes('p-6')
      );
      expect(skeletonCards).toHaveLength(6);
    });
  });

  describe('APILoadingState', () => {
    it('renders with default message', () => {
      render(<APILoadingState />);
      expect(screen.getByText('Processing...')).toBeInTheDocument();
      expect(screen.getByText('This may take a few moments...')).toBeInTheDocument();
    });

    it('renders with custom message', () => {
      render(<APILoadingState message="Generating questions..." />);
      expect(screen.getByText('Generating questions...')).toBeInTheDocument();
    });

    it('shows progress bar when enabled', () => {
      const { container } = render(<APILoadingState showProgress={true} progress={50} />);
      const progressBar = container.querySelector('.bg-blue-600');
      expect(progressBar).toHaveStyle('width: 50%');
    });

    it('hides progress bar by default', () => {
      const { container } = render(<APILoadingState />);
      const progressBar = container.querySelector('.bg-blue-600');
      expect(progressBar).toBeNull();
    });
  });

  describe('ButtonLoadingState', () => {
    it('renders children when not loading', () => {
      render(
        <ButtonLoadingState loading={false}>
          Click me
        </ButtonLoadingState>
      );
      expect(screen.getByText('Click me')).toBeInTheDocument();
      expect(screen.getByText('Click me')).toHaveClass('opacity-100');
    });

    it('shows spinner when loading', () => {
      render(
        <ButtonLoadingState loading={true}>
          Click me
        </ButtonLoadingState>
      );
      
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(screen.getByText('Click me')).toHaveClass('opacity-0');
    });

    it('handles click events when not loading', () => {
      const handleClick = jest.fn();
      render(
        <ButtonLoadingState loading={false} onClick={handleClick}>
          Click me
        </ButtonLoadingState>
      );
      
      fireEvent.click(screen.getByRole('button'));
      expect(handleClick).toHaveBeenCalled();
    });

    it('prevents click events when loading', () => {
      const handleClick = jest.fn();
      render(
        <ButtonLoadingState loading={true} onClick={handleClick}>
          Click me
        </ButtonLoadingState>
      );
      
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
    });
  });

  describe('LoadingOverlay', () => {
    it('renders children without overlay when not shown', () => {
      render(
        <LoadingOverlay show={false}>
          <div>Content</div>
        </LoadingOverlay>
      );
      
      expect(screen.getByText('Content')).toBeInTheDocument();
      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });

    it('shows overlay when enabled', () => {
      render(
        <LoadingOverlay show={true}>
          <div>Content</div>
        </LoadingOverlay>
      );
      
      expect(screen.getByText('Content')).toBeInTheDocument();
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('shows custom message in overlay', () => {
      render(
        <LoadingOverlay show={true} message="Processing...">
          <div>Content</div>
        </LoadingOverlay>
      );
      
      expect(screen.getByText('Processing...')).toBeInTheDocument();
    });
  });
});