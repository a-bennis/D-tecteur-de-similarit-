/**
 * Chat Models for Angular Chatbot Integration
 */

// ===== CORE CHAT INTERFACES =====

/**
 * Chat message model
 */
export interface ChatMessage {
  id: string;
  type?: 'user' | 'bot';        // Made optional for backward compatibility
  content: string;              // User input or bot response (formatted message)
  timestamp: Date;
  sender?: string;              // Message sender identifier (for system messages)
  conversationId?: string;      // Associated conversation/session ID
  isTyping?: boolean;           // For loading indicator
  similarityResults?: SimilarityResult[];  // Structured results for UI interaction
  metadata?: {
    processingTime?: number;
    queryType?: 'similarity' | 'general' | 'issue_key_lookup';
    backend?: boolean;          // Indicates if response came from backend
    intent?: string;            // Detected intent for this message
    suggestions?: string[];     // Suggestions for next actions
    isWelcomeMessage?: boolean;
    searchResults?: any[];       // Allow storing search results
    analysis?: string;          // For solution analysis text
    // Additional fields for issue key lookup
    issueKey?: string;          // Found issue key
    confidence?: number;        // Confidence score
    success?: boolean;          // Operation success status
  };
}

/**
 * Chat conversation model
 */
export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
  metadata?: {
    totalMessages?: number;
    lastActivity?: Date;
    tags?: string[];
  };
}

/**
 * Generic API response wrapper for chat messages from our specific backend
 */
export interface ApiResponse {
  success: boolean;
  response: string;         // The main text response from the bot
  intent: string;
  suggestions: string[];
  search_results: any[];
  analysis?: string;        // Analysis text from the backend
  conversation_state: string;
  timestamp: string;        // ISO 8601 date string
  error?: string;
}

/**
 * Similarity search result
 */
export interface SimilarityResult {
  id: string;
  title: string;
  description: string;
  similarity: number;           // 0-1 similarity score
  category: string;
  tags: string[];
  metadata: any;
}

/**
 * Quick action for chat interface
 */
export interface QuickAction {
  id: string;
  label: string;
  icon?: string;
  action: string;
  category?: string;
}

/**
 * Chat settings
 */
export interface ChatSettings {
  autoScroll: boolean;
  showTimestamps: boolean;
  enableNotifications: boolean;
  maxMessages: number;
  theme: 'light' | 'dark' | 'auto';
}

// ===== CHATBOT SPECIFIC INTERFACES =====

/**
 * Chatbot message for backend communication
 */
export interface ChatbotMessage {
  content: string;
  sender?: 'user' | 'assistant' | 'system';
  timestamp?: string;
  sessionId?: string;
  messageId?: string;
}

/**
 * Chatbot response from backend
 */
export interface ChatbotResponse {
  response: string;
  intent: string;
  session_id: string;
  message_id: string;
  conversation_history: ChatbotMessage[];
  metadata: {
    processing_time: number;
    context_used: boolean;
    model_name: string;
    confidence_score?: number;
    suggested_actions?: string[];
    detected_entities?: any[];
  };
  success: boolean;
  timestamp: string;
}

// ===== CONSTANTS =====

/**
 * Default quick actions
 */
export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'search-tickets',
    label: 'Search Tickets',
    icon: 'pi pi-search',
    action: 'search',
    category: 'search'
  },
  {
    id: 'show-stats',
    label: 'System Stats',
    icon: 'pi pi-chart-bar',
    action: 'stats',
    category: 'system'
  },
  {
    id: 'help',
    label: 'Help',
    icon: 'pi pi-question-circle',
    action: 'help',
    category: 'support'
  },
  {
    id: 'clear-chat',
    label: 'Clear Chat',
    icon: 'pi pi-trash',
    action: 'clear',
    category: 'utility'
  }
];

/**
 * Default chat settings
 */
export const DEFAULT_SETTINGS: ChatSettings = {
  autoScroll: true,
  showTimestamps: true,
  enableNotifications: false,
  maxMessages: 100,
  theme: 'auto'
};

// ===== UTILITY TYPES =====

/**
 * Chat status
 */
export type ChatStatus = 'idle' | 'typing' | 'processing' | 'error';

/**
 * Message type for UI rendering
 */
export type MessageType = 'text' | 'results' | 'error' | 'system';

/**
 * Search type for backend queries
 */
export type SearchType = 'hybrid' | 'semantic' | 'keyword' | 'graph';
