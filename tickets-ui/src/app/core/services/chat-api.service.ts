import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject, of } from 'rxjs';
import { catchError, map, tap, retry, timeout } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { 
  ChatMessage, 
  ChatConversation, 
  ApiResponse, 
  SimilarityResult,
  ChatbotMessage,
  ChatbotResponse
} from '../../models/chat.model';

// Backend API interfaces
export interface SearchRequest {
  query: string;
  top_k?: number;
  search_type?: string;
  limit?: number;
  session_id?: string;
}

export interface SearchResponse {
  results: any[];
  search_time: number;
  query: string;
  total_candidates: number;
  metadata: any;
  status: string;
  message: string;
  search_type?: string;
}

export interface HealthResponse {
  status: string;
  message?: string;
  overall_status?: string;
  neo4j_connected?: boolean;
  qdrant_connected?: boolean;
  clustering_enabled?: boolean;
  total_tickets?: number;
  components?: any;
  services?: any[];
  uptime_seconds?: number;
  version?: string;
}

export interface StatsResponse {
  total_searches: number;
  avg_response_time: number;
  databases: any;
  models: any;
  clustering?: any;
}

export interface SolutionRequest {
  query: string;
  ticket_id?: string;
  top_k?: number;
}

export interface SolutionResponse {
  solutions: any[];
  resolved_tickets_found: number;
  implementation_descriptions: any[];
  ai_enhanced_solutions: any[];
  expert_recommendations: any[];
  expert_insights?: {
    experts: Array<{
      expert_name: string;
      expertise_area: string;
      expertise_level: number;
      expertise_type: string;
      recommendation_type: string;
    }>;
    insights: string[];
    analysis: {
      response: string;
      model_used: string;
      generated_by: string;
      based_on_results: number;
      success: boolean;
    };
    context_tickets: number;
    ai_powered: boolean;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ChatApiService {
  // Use environment configuration instead of hardcoded URL
  private readonly baseUrl = environment.apiUrl;
  private readonly apiPrefix = ''; // Remove /v1 since it's already in the baseUrl
  private readonly timeout = 300000; // 300 seconds (5 minutes) timeout to match backend Ollama timeout
  
  // Chat state management
  private conversationsSubject = new BehaviorSubject<ChatConversation[]>([]);
  public conversations$ = this.conversationsSubject.asObservable();
  
  private currentConversationSubject = new BehaviorSubject<string>('');
  public currentConversation$ = this.currentConversationSubject.asObservable();
  
  private isConnectedSubject = new BehaviorSubject<boolean>(false);
  public isConnected$ = this.isConnectedSubject.asObservable();

  private conversations: ChatConversation[] = [];

  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    })
  };

  constructor(private http: HttpClient) {
    this.initializeService();
  }

  private initializeService(): void {
    // Check backend connection on service initialization
    this.checkBackendHealth().subscribe({
      next: (health) => {
        this.isConnectedSubject.next(health.status === 'success' || health.overall_status === 'healthy');
        console.log(' Backend connection established:', health);
      },
      error: (error) => {
        this.isConnectedSubject.next(false);
        console.warn('⚠️ Backend connection failed:', error);
      }
    });
  }

  // ===== BACKEND API METHODS =====

  /**
   * Check FastAPI backend health (alias for checkBackendHealth)
   */
  checkFastApiHealth(): Observable<boolean> {
    return this.checkBackendHealth().pipe(
      map(health => health.status === 'success' || health.overall_status === 'healthy'),
      catchError(() => of(false))
    );
  }

  /**
   * Get service status (compatibility method)
   */
  getServiceStatus(): Observable<any> {
    return this.getSystemStats().pipe(
      map(stats => ({
        csvLoaded: true,
        ollamaAvailable: stats.models && Object.keys(stats.models).length > 0,
        backendConnected: true,
        stats: stats
      })),
      catchError(() => of({
        csvLoaded: false,
        ollamaAvailable: false,
        backendConnected: false
      }))
    );
  }

  /**
   * Check backend health status - OPTIMIZED to reduce frequency
   */
  checkBackendHealth(): Observable<HealthResponse> {
    // Add a small delay to prevent rapid successive calls
    return this.http.get<HealthResponse>(`${this.baseUrl}${this.apiPrefix}/health`, this.httpOptions)
      .pipe(
        timeout(this.timeout),
        retry(1), // Reduced from 2 to 1
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Search tickets using the RAG system via chatbot endpoint
   */
  searchTickets(request: SearchRequest): Observable<SearchResponse> {
    console.log('🔍 Searching tickets:', request);
    
    // Use the chatbot endpoint with proper database type
    const chatRequest = {
      message: request.query,
      database_type: 'tickets_equipe',
      session_id: request.session_id || undefined,
      context: {
        search_type: request.search_type || 'similarity',
        top_k: request.top_k || 5
      }
    };

    return this.http.post<any>(`${this.baseUrl}${this.apiPrefix}/chatbot/chat`, chatRequest, this.httpOptions)
      .pipe(
        timeout(this.timeout),
        retry(1),
        map(chatResponse => {
          console.log('💬 Chat response for tickets_equipe:', chatResponse);

          // Transform chat response to SearchResponse format
          const searchResponse: SearchResponse = {
            results: chatResponse.search_results || [],
            total_candidates: chatResponse.search_results?.length || 0,
            search_time: 0.1, // Default search time
            query: request.query,
            metadata: chatResponse.metadata || {},
            status: chatResponse.success ? 'success' : 'error',
            message: chatResponse.response || 'Search completed',
            search_type: request.search_type || 'similarity'
          };

          console.log('🔄 Transformed search response:', searchResponse);
          return searchResponse;
        }),
        tap(response => {
          console.log(`🔍 Search completed:`, response);
        }),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Get system statistics
   */
  getSystemStats(): Observable<StatsResponse> {
    return this.http.get<StatsResponse>(`${this.baseUrl}${this.apiPrefix}/system/stats`, this.httpOptions)
      .pipe(
        timeout(this.timeout),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Get ticket context by ID
   */
  getTicketContext(ticketId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}${this.apiPrefix}/ticket/${ticketId}`, this.httpOptions)
      .pipe(
        timeout(this.timeout),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Get related tickets
   */
  getRelatedTickets(ticketId: string, depth: number = 2): Observable<any> {
    return this.http.get(`${this.baseUrl}${this.apiPrefix}/tickets/${ticketId}/related?depth=${depth}`, this.httpOptions)
      .pipe(
        timeout(this.timeout),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Regenerate embeddings (background task)
   */
  regenerateEmbeddings(): Observable<any> {
    return this.http.post(`${this.baseUrl}${this.apiPrefix}/embeddings/regenerate`, {}, this.httpOptions)
      .pipe(
        timeout(60000), // 1 minute timeout for this operation
        catchError(this.handleError.bind(this))
      );
  }

  // ===== CHAT FUNCTIONALITY =====

  /**
   * Analyze similarity with intelligent chat detection - ENHANCED
   * Now uses the smart conversational chatbot endpoint that detects greetings
   */
  analyzeSimilarity(query: string): Observable<ApiResponse> {
    //  NOUVELLE LOGIQUE: Utiliser l'endpoint chat intelligent au lieu de search direct
    return this.sendChatMessage(query).pipe(
      catchError(error => {
        console.error('Erreur dans analyzeSimilarity, fallback activé:', error);
        return this.analyzeSimilarityFallback(query);
      })
    );
  }

  /**
   * NOUVEAU: Envoyer un message au chatbot conversationnel intelligent
   */
  private sendChatMessage(message: string): Observable<any> {
    const chatRequest = {
      message: message,
      user_id: 'web-user',
      session_id: this.generateId(),
      context: {}
    };

    return this.http.post<any>(`${this.baseUrl}${this.apiPrefix}/chatbot/chat`, chatRequest, this.httpOptions).pipe(
      timeout(this.timeout),
      catchError(error => {
        console.warn('Chat endpoint failed, falling back to search:', error);
        throw error;
      })
    );
  }

  /**
   * NOUVEAU: Envoyer un message au chatbot avec support pour database_type
   */
  sendChatMessageWithDatabase(message: string, databaseType: string, sessionId?: string): Observable<any> {
    const chatRequest = {
      message: message,
      user_id: 'web-user',
      session_id: sessionId || this.generateId(),
      database_type: databaseType,
      context: {}
    };

    return this.http.post<any>(`${this.baseUrl}${this.apiPrefix}/chatbot/chat`, chatRequest, this.httpOptions).pipe(
      timeout(this.timeout),
      tap(response => {
        console.log(`💬 Chat response for ${databaseType}:`, response);
      }),
      catchError(this.handleError.bind(this))
    );
  }

  /**
   * Créer ou récupérer une session de chat pour un type de base de données
   */
  createChatSession(databaseType: string): Observable<any> {
    const sessionRequest = {
      database_type: databaseType,
      user_id: 'web-user'
    };

    return this.http.post<any>(`${this.baseUrl}${this.apiPrefix}/chatbot/session`, sessionRequest, this.httpOptions).pipe(
      timeout(this.timeout),
      tap(response => {
        console.log(` Session created for ${databaseType}:`, response);
      }),
      catchError(this.handleError.bind(this))
    );
  }

  /**
   * Obtenir les statistiques d'une session de chat
   */
  getChatSessionStats(sessionId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}${this.apiPrefix}/chatbot/session/${sessionId}/stats`, this.httpOptions).pipe(
      timeout(this.timeout),
      catchError(this.handleError.bind(this))
    );
  }

  /**
   * Convertir les résultats du chat en format SimilarityResult
   */
  private mapChatResultsToSimilarity(chatResults: any[]): SimilarityResult[] {
    if (!chatResults || chatResults.length === 0) {
      return [];
    }

    return chatResults.map((result, index) => ({
      id: result.ticket_id || result.id || `result-${index}`,
      title: result.title || result.summary || 'Untitled',
      description: result.description || result.content || '',
      similarity: result.similarity_score || result.score || result.similarity || 0.0,
      category: result.category || result.status || result.type || 'General',
      tags: result.labels ? result.labels.split(',') : (result.tags || []),
      metadata: {
        search_type: result.search_type || 'unknown',
        match_type: result.match_type || 'unknown',
        source: result.source || 'chat'
      }
    }));
  }

  /**
   * Méthode de fallback pour l'ancienne logique de recherche directe
   */
  private analyzeSimilarityFallback(query: string): Observable<ApiResponse> {
    const searchRequest: SearchRequest = {
      query: query,
      search_type: 'hybrid',
      limit: 5
    };

    return this.searchTickets(searchRequest).pipe(
      map(searchResponse => {
        const response: ApiResponse = {
          success: true,
          response: this.formatSearchResults(searchResponse),
          intent: 'search_fallback',
          suggestions: this.generateSuggestions(searchResponse.results),
          search_results: searchResponse.results,
          conversation_state: 'ticket_search',
          timestamp: new Date().toISOString()
        };
        return response;
      }),
      catchError(error => {
        const errorResponse: ApiResponse = {
          success: false,
          response: error.message || 'Échec de l\'analyse de similarité',
          intent: 'error',
          suggestions: [],
          search_results: [],
          conversation_state: 'error',
          timestamp: new Date().toISOString(),
          error: error.message
        };
        return of(errorResponse);
      })
    );
  }

  /**
   * Save chat history (compatibility method)
   */
  saveChatHistory(conversationId: string, messages: ChatMessage[]): Observable<boolean> {
    // Update the conversation in memory
    const conversations = this.conversationsSubject.value;
    const conversationIndex = conversations.findIndex(c => c.id === conversationId);
    
    if (conversationIndex >= 0) {
      conversations[conversationIndex].messages = messages;
      conversations[conversationIndex].updatedAt = new Date();
      this.conversationsSubject.next(conversations);
      return of(true);
    }
    
    return of(false);
  }

  /**
   * Sends a message to the backend and returns the full API response.
   * @param conversationId The ID of the current conversation.
   * @param message The user's message.
   * @returns An observable of the API response.
   */
  sendMessage(conversationId: string, message: string): Observable<ApiResponse> {
    const body = { 
      message: message, 
      user_id: conversationId // Use conversationId as user_id
    };
    return this.http.post<ApiResponse>(`${this.baseUrl}${this.apiPrefix}/chatbot/chat`, body);
  }

  /**
   * Map search results to similarity results format
   */
  private mapSearchResultsToSimilarity(searchResults: any[]): SimilarityResult[] {
    return searchResults.map((result, index) => ({
      id: result.id || `result-${index}`,
      title: result.title || result.summary || 'Untitled',
      description: result.description || result.content || '',
      similarity: result.score || result.similarity || 0.8,
      category: result.category || result.type || 'General',
      tags: result.tags || [],
      metadata: result.metadata || {}
    }));
  }

  /**
   * Process user message through the RAG system
   */
  private processUserMessage(message: string, conversationId?: string): Observable<ChatMessage> {
    const searchRequest: SearchRequest = {
      query: message,
      search_type: 'hybrid',
      limit: 5
    };

    return this.searchTickets(searchRequest).pipe(
      map(searchResponse => {
        // Convert search results to similarity results
        const similarityResults: SimilarityResult[] = searchResponse.results.map((result, index) => ({
          id: result.id || `result-${index}`,
          title: result.title || result.summary || 'Untitled',
          description: result.description || result.content || '',
          similarity: result.score || result.similarity || 0.8,
          category: result.category || result.type || 'General',
          tags: result.tags || [],
          metadata: result.metadata || {}
        }));

        // Create bot response message
        const botMessage: ChatMessage = {
          id: this.generateId(),
          content: this.formatSearchResults(searchResponse),
          type: 'bot',
          timestamp: new Date(),
          conversationId: conversationId || this.currentConversationSubject.value,
          similarityResults: similarityResults,
          metadata: {
            processingTime: searchResponse.search_time,
            queryType: 'similarity',
            backend: true,
            intent: 'search',
            suggestions: this.generateSuggestions(searchResponse.results)
          }
        };

        this.addMessageToConversation(conversationId || 'default', botMessage);
        return botMessage;
      })
    );
  }

  /**
   * Format search results into a readable response
   */
  private formatSearchResults(searchResponse: SearchResponse): string {
    if (!searchResponse.results || searchResponse.results.length === 0) {
      return "I couldn't find any similar tickets for your query. Please try rephrasing your question or providing more specific details.";
    }

    const topResults = searchResponse.results.slice(0, 3);
    let response = `I found ${searchResponse.results.length} similar tickets. Here are the most relevant ones:\n\n`;

    topResults.forEach((result, index) => {
      response += `${index + 1}. **${result.title || result.summary || 'Untitled'}**\n`;
      response += `   ${result.description || result.content || 'No description available'}\n`;
      if (result.score) {
        response += `   Similarity: ${(result.score * 100).toFixed(1)}%\n`;
      }
      response += '\n';
    });

    response += `Search completed in ${searchResponse.search_time.toFixed(2)} seconds.`;
    return response;
  }

  /**
   * Generate suggestions based on search results
   */
  private generateSuggestions(results: any[]): string[] {
    const suggestions = [];
    
    if (results.length > 0) {
      suggestions.push("Show me more details about the first result");
      suggestions.push("Find related tickets");
      suggestions.push("Search for similar issues");
    }
    
    suggestions.push("How can I prevent this issue?");
    suggestions.push("What are the common causes?");
    
    return suggestions;
  }

  // ===== CONVERSATION MANAGEMENT =====

  /**
   * Create a new conversation
   */
  createConversation(title?: string): ChatConversation {
    const conversation: ChatConversation = {
      id: this.generateId(),
      title: title || 'New Conversation',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true
    };

    this.conversations.push(conversation);
    this.conversationsSubject.next([...this.conversations]);
    this.currentConversationSubject.next(conversation.id);
    
    return conversation;
  }

  /**
   * Get conversation by ID
   */
  getConversation(id: string): ChatConversation | undefined {
    return this.conversations.find(c => c.id === id);
  }

  /**
   * Get all conversations
   */
  getConversations(): Observable<ChatConversation[]> {
    return this.conversations$;
  }

  /**
   * Delete conversation
   */
  deleteConversation(id: string): void {
    this.conversations = this.conversations.filter(c => c.id !== id);
    this.conversationsSubject.next([...this.conversations]);
    
    if (this.currentConversationSubject.value === id) {
      const remaining = this.conversations[0];
      this.currentConversationSubject.next(remaining?.id || '');
    }
  }

  /**
   * Set current conversation
   */
  setCurrentConversation(id: string): void {
    this.currentConversationSubject.next(id);
  }

  // ===== UTILITY METHODS =====

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'Une erreur s\'est produite';
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Erreur côté client: ${error.error.message}`;
    } else {
      // Server-side error
      if (error.status === 0) {
        errorMessage = 'Impossible de se connecter au serveur. Vérifiez que le serveur backend fonctionne sur le port 8000.';
      } else if (error.status === 408 || error.message?.includes('timeout')) {
        errorMessage = 'La requête a pris trop de temps. Le serveur Ollama est peut-être occupé. Veuillez réessayer.';
      } else if (error.status === 500) {
        errorMessage = 'Erreur interne du serveur. Le service Ollama pourrait être indisponible.';
      } else if (error.status === 503) {
        errorMessage = 'Service temporairement indisponible. Le serveur Ollama est peut-être en cours de démarrage.';
      } else {
        errorMessage = `Erreur serveur: ${error.status} - ${error.message}`;
      }
    }
    
    console.error('❌ API Error:', error);
    return throwError(() => new Error(errorMessage));
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  private addMessageToConversation(conversationId: string, message: ChatMessage): void {
    let conversation = this.conversations.find(c => c.id === conversationId);
    
    if (!conversation) {
      // Create conversation if it doesn't exist
      conversation = this.createConversation();
      conversationId = conversation.id;
      message.conversationId = conversationId;
    }
    
    conversation.messages.push(message);
    conversation.updatedAt = new Date();
    
    this.conversationsSubject.next([...this.conversations]);
  }

  async getSolutionRecommendations(request: SolutionRequest): Promise<SolutionResponse> {
    try {
      console.log('🤖 Getting AI solution recommendations:', request);
      
      // Use the solution-recommendations endpoint with proper API prefix
      const response = await fetch(`${this.baseUrl}${this.apiPrefix}/solution-recommendations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: request.query,
          ticket_id: request.ticket_id,
          top_k: request.top_k || 5
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const solutionResponse = await response.json();
      console.log(' Solution recommendations response:', solutionResponse);

      return solutionResponse;

    } catch (error) {
      console.error(' Error getting solution recommendations:', error);
      throw error;
    }
  }
}
