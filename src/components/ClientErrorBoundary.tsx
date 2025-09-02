'use client';

import React from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { createErrorHandler } from '@/lib/error-handler';

/**
 * Client-side error boundary wrapper for the entire app
 */
export function ClientErrorBoundary({ children }: { children: React.ReactNode }) {
  const handleError = createErrorHandler('ClientErrorBoundary');

  return (
    <ErrorBoundary onError={handleError}>
      {children}
    </ErrorBoundary>
  );
}

export default ClientErrorBoundary;