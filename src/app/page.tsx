'use client';

import { useState, useEffect } from 'react';
import { ClientErrorBoundary } from '@/components/ClientErrorBoundary';
import { autoLoadDemoData, getDemoDataStats } from '@/lib/demo-data-loader';

export default function Home() {
  const [demoDataLoaded, setDemoDataLoaded] = useState(false);
  const [demoStats, setDemoStats] = useState<{
    questions: number;
    contentChunks: number;
    topicDistribution: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    // Auto-load demo data when component mounts
    const loadData = async () => {
      await autoLoadDemoData();
      const stats = getDemoDataStats();
      setDemoDataLoaded(stats.isLoaded);
      setDemoStats(stats);
    };
    
    loadData();
  }, []);

  const handleStartQuiz = () => {
    if (demoDataLoaded) {
      // TODO: This will be connected to the quiz interface in future tasks
      alert(`Quiz functionality will be implemented in upcoming tasks!\n\nDemo data loaded:\n- ${demoStats?.questions || 0} questions\n- ${demoStats?.contentChunks || 0} content chunks`);
    } else {
      alert('Demo data is still loading. Please wait a moment and try again.');
    }
  };

  return (
    <ClientErrorBoundary>
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <header 
        className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700"
        role="banner"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 sm:h-20">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                  <span className="text-2xl mr-2" role="img" aria-label="Drone">🛩️</span>
                  <span className="hidden xs:inline">Canadian Drone Quiz</span>
                  <span className="xs:hidden">Drone Quiz</span>
                </h1>
              </div>
            </div>
            <nav className="hidden sm:block" role="navigation" aria-label="Main navigation">
              <div className="ml-4 sm:ml-10 flex items-baseline space-x-2 sm:space-x-4">
                <a
                  href="#about"
                  className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white px-2 sm:px-3 py-2 rounded-md text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Learn about the Canadian Drone Quiz app"
                >
                  About
                </a>
                <a
                  href="#topics"
                  className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white px-2 sm:px-3 py-2 rounded-md text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="View available quiz topics"
                >
                  Topics
                </a>
              </div>
            </nav>
            
            {/* Mobile menu button */}
            <button
              className="sm:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Open navigation menu"
              aria-expanded="false"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main 
        className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
        role="main"
        id="main-content"
      >
        <div className="max-w-4xl mx-auto text-center">
          {/* Hero Section */}
          <div className="mb-8 sm:mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white md:text-5xl lg:text-6xl mb-4 sm:mb-6 leading-tight">
              Master Canadian Drone Regulations
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-300 mb-6 sm:mb-8 max-w-3xl mx-auto leading-relaxed px-2">
              Practice with questions generated from official Transport Canada regulations. 
              Prepare for your drone pilot certification with accurate, regulation-based quizzes 
              covering airspace, altitude limits, weather, and safety requirements.
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 mb-8 sm:mb-12">
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
              <div className="text-3xl sm:text-4xl mb-3 sm:mb-4" role="img" aria-label="Books">📚</div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Official Regulations
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                Questions based on Canadian Aviation Regulations (CAR) Part IX and Transport Canada documents
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
              <div className="text-3xl sm:text-4xl mb-3 sm:mb-4" role="img" aria-label="Mobile phone">📱</div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Mobile Optimized
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                Study anywhere with a responsive interface designed for mobile and desktop
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow sm:col-span-2 lg:col-span-1">
              <div className="text-3xl sm:text-4xl mb-3 sm:mb-4" role="img" aria-label="Floppy disk">💾</div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Progress Tracking
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                Your progress is saved locally - no account required, study at your own pace
              </p>
            </div>
          </div>

          {/* Call to Action */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 sm:p-8 mb-6 sm:mb-8">
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-3 sm:mb-4">
              Ready to Start Studying?
            </h3>
            <p className="text-gray-600 dark:text-gray-300 mb-4 sm:mb-6 leading-relaxed">
              Choose from topics including airspace regulations, altitude limits, weather requirements, 
              and safety procedures. Get immediate feedback with detailed explanations and regulation citations.
            </p>
            <div className="flex flex-col items-center space-y-4">
              <button
                onClick={handleStartQuiz}
                disabled={!demoDataLoaded}
                className={`font-semibold py-3 sm:py-4 px-6 sm:px-8 rounded-lg text-base sm:text-lg transition-all duration-200 shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 min-h-[44px] touch-target ${
                  demoDataLoaded
                    ? 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white transform hover:scale-105 active:scale-95'
                    : 'bg-gray-400 text-gray-200 cursor-not-allowed'
                }`}
                aria-label={demoDataLoaded ? 'Start taking the drone quiz' : 'Loading quiz data, please wait'}
              >
                {demoDataLoaded ? 'Start Quiz' : 'Loading Demo Data...'}
              </button>
              
              {demoDataLoaded && demoStats && (
                <div className="text-sm text-gray-600 dark:text-gray-400 text-center" role="status" aria-live="polite">
                  <p>✅ Demo content loaded: {demoStats.questions} questions ready</p>
                  <p className="text-xs mt-1">
                    Topics: {Object.keys(demoStats.topicDistribution).length} available
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Topics Preview */}
          <section id="topics" className="text-left" aria-labelledby="topics-heading">
            <h3 id="topics-heading" className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-6 text-center">
              Quiz Topics
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Airspace</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  Controlled and uncontrolled airspace regulations
                </p>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Altitude Limits</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  Maximum altitude restrictions and exceptions
                </p>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Weather</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  Weather minimums and flight conditions
                </p>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Safety</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  Safety procedures and emergency protocols
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer 
        className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 no-print"
        role="contentinfo"
      >
        <div className="max-w-7xl mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center space-y-4 sm:space-y-0">
            <div className="text-center sm:text-left">
              <p className="text-gray-600 dark:text-gray-300 text-sm">
                © 2024 Canadian Drone Quiz App. Based on Transport Canada regulations.
              </p>
            </div>
            <nav className="flex flex-wrap justify-center sm:justify-end space-x-4 sm:space-x-6" role="navigation" aria-label="Footer navigation">
              <a
                href="#about"
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-1 py-1"
                aria-label="Learn more about this app"
              >
                About
              </a>
              <a
                href="https://tc.canada.ca/en/aviation/drone-safety"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-1 py-1"
                aria-label="Visit Transport Canada's official drone safety regulations (opens in new tab)"
              >
                Official Regulations
                <span className="sr-only"> (opens in new tab)</span>
              </a>
              <a
                href="#topics"
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-1 py-1"
                aria-label="View available quiz topics"
              >
                Quiz Topics
              </a>
            </nav>
          </div>
        </div>
      </footer>
      </div>
    </ClientErrorBoundary>
  );
}
