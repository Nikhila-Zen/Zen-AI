// Types for the centralized database schema

export interface User {
  id: string;
  platform: string;
  platform_user_id: string;
  username: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  platform: string;
  user_id: string;
  status: 'active' | 'archived' | 'deleted';
  created_at: string;
  updated_at: string;
}

export interface Query {
  id: string;
  conversation_id: string;
  user_message: string;
  timestamp: string;
}

export interface Response {
  id: string;
  query_id: string;
  ai_response: string;
  timestamp: string;
}

export interface Reaction {
  id: string;
  response_id: string;
  user_id: string;
  reaction_type: string;
  timestamp: string;
}

export interface PlatformEvent {
  platform: string;
  eventType: string;
  payload: any;
  timestamp: string;
}

export interface AIResponse {
  response: string;
  model: string;
  timestamp: string;
}