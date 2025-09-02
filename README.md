# Canadian Drone Quiz App

A comprehensive quiz application for Canadian drone certification preparation, built with Next.js 14, TypeScript, and Tailwind CSS.

## Features

- Interactive quiz interface with multiple question types
- AI-powered question generation using HuggingFace API
- Progress tracking and performance analytics
- Responsive design for all devices
- Real-time feedback and explanations

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- HuggingFace API key

### Installation

1. Clone the repository
2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```

4. Add your HuggingFace API key to `.env.local`:
```
HUGGINGFACE_API_KEY=your_api_key_here
```

5. Run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Deployment

This app is configured for deployment on Vercel:

1. Connect your repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

## Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **AI Integration**: HuggingFace API
- **Deployment**: Vercel
