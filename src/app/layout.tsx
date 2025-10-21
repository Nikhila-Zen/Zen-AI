import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ZENAI Centralized Chatbot Platform',
  description: 'Unified platform for Slack, Discord, Telegram, WhatsApp, and Twitch chatbots',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}