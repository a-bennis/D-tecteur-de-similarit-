import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked, ChangeDetectorRef } from '@angular/core';
import { Subject, takeUntil, firstValueFrom, map } from 'rxjs';
import { MenuItem } from 'primeng/api';
import { ChatApiService, SearchRequest, SearchResponse, SolutionRequest, SolutionResponse } from '../../core/services/chat-api.service';
import { 
  ChatMessage, 
  ChatConversation, 
  ApiResponse, 
  QuickAction, 
  QUICK_ACTIONS,
  DEFAULT_SETTINGS,
  ChatSettings
} from '../../models/chat.model';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-chat',
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.scss'],
  host: {
    class: 'block h-full'
  }
})
export class ChatComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messageInput') messageInput!: ElementRef<HTMLTextAreaElement>;
  @ViewChild('chatContainer') chatContainer!: ElementRef<HTMLDivElement>;

  // Component state
  private destroy$ = new Subject<void>();
  private shouldAutoScroll = true;
  private sessionStartTime = new Date();

  // Chat data
  messages: ChatMessage[] = [];
  currentConversation: ChatConversation | null = null;
  conversations: ChatConversation[] = [];
  
  // UI state
  isLoading = false;
  currentMessage = '';
  
  // Settings
  settings: ChatSettings = { ...DEFAULT_SETTINGS };
  quickActions: QuickAction[] = QUICK_ACTIONS;

  // New properties for modern interface
  searchConversations: string = '';
  conversationType: string = 'all';
  conversationTypes = [
    { label: 'Tous', value: 'all' },
    { label: 'Récents', value: 'recent' },
    { label: 'Favoris', value: 'favorites' }
  ];

  // Menu items
  chatMenuItems: MenuItem[] = [];
  settingsMenuItems: MenuItem[] = [];
  
  // Session statistics
  sessionStats = {
    messagesSent: 0,
    searchesPerformed: 0,
    sessionStartTime: new Date(),
    totalTickets: 0
  };
  
  // Recent searches
  recentSearches: Array<{query: string, timestamp: Date}> = [];

  // Backend status
  backendStatus = {
    connected: false,
    neo4j: false,
    qdrant: false,
    totalTickets: 0
  };

  // Server status tracking
  serverStatus: 'connected' | 'disconnected' | 'checking' = 'checking';
  backendHealth: any = null;

  suggestions: string[] = [];
  isLoadingSolutions = false;
  aiSolutions: any[] = [];
  solutionInsights: any = {};
  lastUserMessage = '';

  constructor(
    private chatApiService: ChatApiService,
    private http: HttpClient,
    private cd: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initializeMenus();
    this.initializeChat();
    this.subscribeToConnectionStatus();
    this.checkBackendStatus();
    this.loadConversations();
    
    // Initialize current conversation
    if (this.conversations.length > 0) {
      this.currentConversation = this.conversations[0];
    }
    
    // Load session stats from localStorage if available
    this.loadSessionStats();
    this.loadRecentSearches();
    
    // Check backend status immediately and then periodically
    this.checkBackendStatus();
    
    // Set up periodic health checks every 30 seconds
    setInterval(() => {
      this.checkBackendStatus();
    }, 30000);

    // Subscribe to chat service connection status
    this.chatApiService.isConnected$.subscribe(connected => {
      // Remove the problematic line that was causing the linter error
      console.log('Chat service connection status:', connected);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngAfterViewChecked(): void {
    if (this.shouldAutoScroll && this.settings.autoScroll) {
      this.scrollToBottom();
      this.shouldAutoScroll = false;
    }
  }

  /**
   * Initialize menu items
   */
  private initializeMenus(): void {
    this.chatMenuItems = [
      {
        label: 'Exporter la conversation',
        icon: 'pi pi-download',
        command: () => this.exportConversation()
      },
      {
        label: 'Copier le lien',
        icon: 'pi pi-link',
        command: () => this.copyConversationLink()
      },
      { separator: true },
      {
        label: 'Effacer la conversation',
        icon: 'pi pi-trash',
        command: () => this.clearChat()
      }
    ];

    this.settingsMenuItems = [
      {
        label: 'Préférences',
        icon: 'pi pi-cog',
        command: () => this.openSettings()
      },
      {
        label: 'Raccourcis clavier',
        icon: 'pi pi-keyboard',
        command: () => this.showShortcuts()
      },
      { separator: true },
      {
        label: 'À propos',
        icon: 'pi pi-info-circle',
        command: () => this.showAbout()
      }
    ];
  }

  /**
   * Initialize chat with welcome message
   */
  private initializeChat(): void {
    const welcomeMessage: ChatMessage = {
      id: this.generateId(),
      type: 'bot',
      content: this.getWelcomeMessage(),
      timestamp: new Date(),
      metadata: {
        queryType: 'general',
        backend: false,
        isWelcomeMessage: true
      }
    };
    
    this.messages = [welcomeMessage];
    this.shouldAutoScroll = true;
  }

  /**
   * Get welcome message content
   */
  private getWelcomeMessage(): string {
    return `**Welcome to AI Solutions Assistant!**

I help you find solutions using team ticket analysis:

**Smart Search**: Find similar tickets  
**AI Solutions**: Generate personalized solutions from resolution history

Simply describe your technical problem and I'll provide similar tickets with AI-generated solutions!

**Examples**: "Card activation failed" • "Authorization batch error" • "PowerCard blank pages"`;
  }

  /**
   * Subscribe to connection status
   */
  private subscribeToConnectionStatus(): void {
    this.chatApiService.isConnected$
      .pipe(takeUntil(this.destroy$))
      .subscribe(connected => {
        console.log('Connection status changed:', connected);
        
        // Only update if we haven't received a health check response yet
        if (!this.backendStatus.connected && connected) {
          this.backendStatus.connected = connected;
          /*
          if (connected && this.messages.length === 1) {
            this.addSystemMessage('🔗 Connexion au serveur en cours de vérification...');
          }
          */
        }
      });
  }

  /**
   * Check backend status
   */
  private checkBackendStatus(): void {
    this.serverStatus = 'checking';
    this.http.get<any>(`${environment.apiUrl}/health`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          console.log('Health check response:', response);
          
          this.backendHealth = response;
          
          // Count healthy services
          const healthyServices = response.services ? response.services.filter((s: any) => s.status === 'healthy').length : 0;
          const totalServices = response.services ? response.services.length : 0;
          
          // Update server status based on service health ratio
          // Consider system operational if more than 75% of services are healthy
          const healthRatio = totalServices > 0 ? healthyServices / totalServices : 0;
          this.serverStatus = healthRatio >= 0.75 ? 'connected' : 'disconnected';
          
          // Update session stats with actual ticket count
          if (response.total_tickets !== undefined) {
            this.sessionStats.totalTickets = response.total_tickets;
          }
          
          this.cd.detectChanges();
          
          // Add appropriate status message based on functionality
          /*
          if (healthyServices === totalServices) {
            this.addSystemMessage(`Tous les services opérationnels ! Recherche hybride disponible avec ${this.sessionStats.totalTickets} tickets.`);
          } else if (healthyServices > 0) {
            this.addSystemMessage(`Système opérationnel (${healthyServices}/${totalServices} services actifs). ${this.sessionStats.totalTickets} tickets disponibles.`);
          } else {
            this.addSystemMessage(`Problèmes critiques détectés (${healthyServices}/${totalServices} services actifs)`);
          }
          */
        },
        error: (error: any) => {
          console.error('Health check error:', error);
          this.serverStatus = 'disconnected';
          this.backendHealth = null;
          this.cd.detectChanges();
        }
      });
  }

  /**
   * Load conversations
   */
  private loadConversations(): void {
    this.chatApiService.conversations$
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (conversations: ChatConversation[]) => {
          this.conversations = conversations;
          if (conversations.length === 0) {
            this.createNewConversation();
          } else if (!this.currentConversation) {
            this.selectConversation(conversations[0]);
          }
        },
        error: (error: any) => {
          console.error('Échec du chargement des conversations:', error);
          this.createNewConversation();
        }
      });
  }

  /**
   * Create new conversation
   */
  createNewConversation(): void {
    const conversation = this.chatApiService.createConversation('Nouvelle Conversation');
    this.currentConversation = conversation;
    this.conversations.unshift(conversation);
    this.initializeChat();
  }

  /**
   * Select conversation
   */
  selectConversation(conversation: ChatConversation): void {
    this.currentConversation = conversation;
    
    // Si la conversation n'a pas de messages ou si le premier message n'est pas un message d'accueil,
    // on s'assure qu'elle commence par le message d'accueil
    if (!conversation.messages || conversation.messages.length === 0 || 
        !conversation.messages[0].metadata?.isWelcomeMessage) {
      
      const welcomeMessage: ChatMessage = {
        id: this.generateId(),
        type: 'bot',
        content: this.getWelcomeMessage(),
        timestamp: new Date(),
        metadata: {
          queryType: 'general',
          backend: false,
          isWelcomeMessage: true
        }
      };
      
      // Si la conversation a déjà des messages, on ajoute le message d'accueil au début
      if (conversation.messages && conversation.messages.length > 0) {
        conversation.messages = [welcomeMessage, ...conversation.messages];
      } else {
        conversation.messages = [welcomeMessage];
      }
    }
    
    this.messages = [...conversation.messages];
    this.chatApiService.setCurrentConversation(conversation.id);
    this.shouldAutoScroll = true;
  }

  /**
   * Get last message preview for conversation list
   */
  getLastMessage(conversation: ChatConversation): string {
    if (!conversation.messages || conversation.messages.length === 0) {
      return 'Aucun message';
    }
    const lastMessage = conversation.messages[conversation.messages.length - 1];
    const content = lastMessage.content.replace(/[#*`]/g, '').trim();
    return content.length > 50 ? content.substring(0, 50) + '...' : content;
  }

  /**
   * Send message to assistant
   */
  sendMessage(): void {
    const message = this.currentMessage.trim();
    if (!message || this.isLoading) {
      return;
    }

    // Capture the user message for AI solutions
    this.lastUserMessage = message;

    // Add user message first (regardless of message type)
    const userMessage: ChatMessage = {
      id: this.generateId(),
      type: 'user',
      content: message,
      timestamp: new Date(),
      metadata: {
        queryType: 'similarity',
        backend: false
      }
    };
    
    this.messages.push(userMessage);
    this.currentMessage = '';
    
    // Update current conversation
    if (this.currentConversation) {
      this.currentConversation.messages = [...this.messages];
      this.currentConversation.updatedAt = new Date();
    }

    // Update session statistics
    this.sessionStats.messagesSent++;
    this.sessionStats.searchesPerformed++;
    this.updateSessionStats('search');
    this.addRecentSearch(message);

    // Add typing indicator
    const typingMessage: ChatMessage = {
      id: 'typing-indicator',
      type: 'bot',
      content: '',
      timestamp: new Date(),
      isTyping: true,
      metadata: {
        queryType: 'general',
        backend: false
      }
    };
    this.messages.push(typingMessage);
    this.shouldAutoScroll = true;
    this.isLoading = true;

    // Force change detection to ensure UI updates
    this.cd.detectChanges();

    // Send all messages to backend/Ollama for intelligent processing
    this.chatApiService.sendChatMessageWithDatabase(message, 'tickets_equipe', this.currentConversation?.id || 'default')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => this.handleBotResponse(response),
        error: (error) => this.handleError(error)
      });
  }

  /**
   * Handle bot response from the chatbot endpoint
   */
  private async handleBotResponse(chatResponse: any) {
    // Remove typing indicator if present
    this.messages = this.messages.filter(msg => msg.id !== 'typing-indicator');
    
    // CRITICAL FIX: Reset loading state
    this.isLoading = false;
    
    // Force change detection to ensure UI updates
    this.cd.detectChanges();

    // If we have search results, automatically generate AI solution for the most similar one
    if (chatResponse.search_results && chatResponse.search_results.length > 0) {
      const mostSimilarTicket = chatResponse.search_results[0]; // Get the ticket with highest similarity
      
      // Check similarity score - use multiple possible fields
      const similarity = mostSimilarTicket.similarity_score || mostSimilarTicket.similarity || mostSimilarTicket.final_similarity || 0;
      
      if (similarity > 0.7) { // Only generate solution for high similarity tickets
        await this.generateAISolutionForTicket(mostSimilarTicket, this.lastUserMessage);
      } else {
        // If similarity is low, show the search results
        const botMessage: ChatMessage = {
          id: this.generateMessageId(),
          content: chatResponse.response || 'Recherche terminée.',
          type: 'bot',
          timestamp: new Date(),
          metadata: {
            intent: chatResponse.intent || 'similarity_search',
            searchResults: chatResponse.search_results || [],
            processingTime: 0,
            backend: true,
            success: chatResponse.success !== false,
            suggestions: chatResponse.suggestions || []
          }
        };
        this.messages.push(botMessage);
      }
    } else {
      // No search results, show the chatbot response
      const botMessage: ChatMessage = {
        id: this.generateMessageId(),
        content: chatResponse.response || 'Aucun ticket similaire trouvé.',
        type: 'bot',
        timestamp: new Date(),
        metadata: {
          intent: chatResponse.intent || 'similarity_search',
          searchResults: chatResponse.search_results || [],
          processingTime: 0,
          backend: true,
          success: chatResponse.success !== false,
          suggestions: chatResponse.suggestions || []
        }
      };
      this.messages.push(botMessage);
    }

    this.scrollToBottom();
  }

  private async generateAISolutionForTicket(ticket: any, originalQuery: string) {
    // Show typing indicator for AI solution generation
    const typingMessage: ChatMessage = {
      id: 'ai-solution-typing',
      content: `Generating personalized AI solution based on ${ticket.ticket_id || ticket.id}...`,
      type: 'bot',
      timestamp: new Date(),
      isTyping: true,
      metadata: {
        intent: 'ai_solution_generation'
      }
    };
    this.messages.push(typingMessage);

    try {
      const solutionRequest: SolutionRequest = {
        query: originalQuery,
        ticket_id: ticket.ticket_id || ticket.id,
        top_k: 1
      };

      const response = await this.chatApiService.getSolutionRecommendations(solutionRequest);
      
      // Remove typing indicator
      this.messages = this.messages.filter(msg => msg.id !== 'ai-solution-typing');
      
      // Get the similarity score from the original ticket
      const similarityScore = ticket.similarity_score || ticket.similarity || ticket.final_similarity || 0;
      
      // Create AI solution message with proper HTML formatting and CSS classes
      let solutionContent = `<h1 class="text-xl font-bold text-color mb-3">Personalized AI Solution based on ${ticket.ticket_id || ticket.id}</h1>`;
      
      // Check if we have implementation description from the ticket itself
      if (ticket.implementation_description) {
        solutionContent += `
        <div class="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg border border-purple-200 dark:border-purple-800 mb-4">
          <h3 class="font-semibold text-purple-700 dark:text-purple-300 mb-2">Successful Implementation</h3>
          <p class="text-purple-600 dark:text-purple-400 text-sm italic">"${ticket.implementation_description}"</p>
        </div>`;
      }

      if (response.ai_enhanced_solutions && response.ai_enhanced_solutions.length > 0) {
        // Debug: log the structure of ai_enhanced_solutions
        console.log('🔍 Structure de ai_enhanced_solutions:', response.ai_enhanced_solutions);
        
        solutionContent += `<h2 class="text-lg font-semibold text-color mt-4 mb-2">AI Generated Solution</h2>
        <div class="space-y-3 text-sm text-color">`;
        
        response.ai_enhanced_solutions.forEach((solution, index) => {
          // Extract the actual AI generated solution from the object
          let solutionText;
          if (solution.ai_generated_solution) {
            solutionText = solution.ai_generated_solution;
          } else {
            // Try different possible field names for the solution content
            solutionText = solution.solution || solution.content || solution.description || solution.enhanced_solution || JSON.stringify(solution);
          }
          
          console.log(`🔍 Solution ${index}:`, solution);
          console.log(`📝 Contenu extrait:`, solutionText);
          
          solutionContent += `
          <div class="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg border border-purple-200 dark:border-purple-800">
            <div class="text-purple-600 dark:text-purple-400 whitespace-pre-line">${this.convertMarkdownToHtml(solutionText)}</div>
          </div>`;
        });
        
        solutionContent += `</div>`;
      } else if (response.expert_insights && response.expert_insights.analysis && response.expert_insights.analysis.response) {
        // Use expert insights analysis when ai_enhanced_solutions is empty
        console.log('🔍 Utilisation de expert_insights.analysis.response:', response.expert_insights.analysis.response);
        
        solutionContent += `<h2 class="text-lg font-semibold text-color mt-4 mb-2">🤖 AI Generated Solution</h2>
        <div class="space-y-3 text-sm text-color">
          <div class="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg border border-purple-200 dark:border-purple-800">
            <p class="text-purple-600 dark:text-purple-400 whitespace-pre-line">${this.convertMarkdownToHtml(response.expert_insights.analysis.response)}</p>
          </div>
        </div>`;
        
        // Add expert recommendations if available
        if (response.expert_insights.experts && response.expert_insights.experts.length > 0) {
          solutionContent += `
          <div class="mt-4">
            <h3 class="text-md font-semibold text-color mb-2">👨‍💻 Recommended Experts</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">`;
          
          response.expert_insights.experts.slice(0, 4).forEach(expert => {
            solutionContent += `
            <div class="bg-purple-50 dark:bg-purple-900/20 p-2 rounded border border-purple-200 dark:border-purple-800">
              <div class="font-medium text-purple-700 dark:text-purple-300 text-sm">${expert.expert_name}</div>
              <div class="text-purple-600 dark:text-purple-400 text-xs">${expert.expertise_area} (${expert.expertise_level} pts)</div>
            </div>`;
          });
          
          solutionContent += `</div></div>`;
        }
      } else {
        // Fallback to implementation description if no AI solutions
        if (ticket.implementation_description) {
          solutionContent += `
          <div class="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg border border-purple-200 dark:border-purple-800 mb-4">
            <div class="flex items-start space-x-3">
              <div class="text-orange-500 mt-0.5">Warning</div>
              <div class="flex-1">
                <div class="text-orange-700 dark:text-orange-300 font-medium">
                  This ticket was ${ticket.status.toLowerCase()}. Here are insights from the failure:
                </div>
                ${ticket.implementation_description ? 
                  `<div class="bg-purple-50 dark:bg-purple-900/20 p-2 rounded border border-purple-200 dark:border-purple-800 mt-2">
                    <h4 class="font-medium text-purple-700 dark:text-purple-300 mb-2">Analysis</h4>
                    <p class="text-sm text-purple-600 dark:text-purple-400">${ticket.implementation_description}</p>
                  </div>` : ''
                }
                <div class="bg-purple-50 dark:bg-purple-900/20 p-2 rounded border border-purple-200 dark:border-purple-800 mt-2">
                  <h4 class="font-medium text-purple-700 dark:text-purple-300 mb-2">Recommended Actions</h4>
                  <div class="text-sm text-purple-600 dark:text-purple-400">
                    ${this.convertMarkdownToHtml(response.expert_insights?.analysis?.response || 'Consider alternative approaches based on why this ticket was discarded.')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
          
          const enhancedMessage: ChatMessage = {
            id: this.generateMessageId(),
            content: solutionContent,
            type: 'bot',
            timestamp: new Date(),
            metadata: {
              ...ticket,
              isDiscarded: true,
              hasImplementationDescription: !!ticket.implementation_description,
              warning: true
            }
          };
          
          this.messages.push(enhancedMessage);
          
          // Add reference info
          const referenceInfo = `
            <div class="text-xs text-purple-500 dark:text-purple-400 mt-2 p-2 bg-purple-50 dark:bg-purple-900/20 rounded">
              <span>💡 Reference ticket: <strong>${ticket.ticket_id || ticket.id}</strong> (${(similarityScore * 100).toFixed(1)}% similarity)</span>
            </div>
          `;
          
          const referenceMessage: ChatMessage = {
            id: this.generateMessageId(),
            content: referenceInfo,
            type: 'bot',
            timestamp: new Date()
          };
          
          this.messages.push(referenceMessage);
        }
      }
      
      // Add metadata section
      solutionContent += `
      <div class="mt-4 pt-3 border-t border-surface">
        <div class="flex items-center justify-between text-xs text-muted-color">
          <span>💡 Reference ticket: <strong>${ticket.ticket_id || ticket.id}</strong> (${(similarityScore * 100).toFixed(1)}% similarity)</span>
        </div>
        <div class="flex items-center justify-between text-xs text-muted-color mt-1">
          <span> Status: ${ticket.status || 'Not specified'} | Assigned to: ${ticket.assignee || 'Unassigned'}</span>
        </div>
      </div>`;

      const aiSolutionMessage: ChatMessage = {
        id: this.generateMessageId(),
        content: solutionContent,
        type: 'bot',
        timestamp: new Date(),
        metadata: {
          intent: 'AI_SOLUTION',
          backend: true,
          success: true
        }
      };

      this.messages.push(aiSolutionMessage);
      this.scrollToBottom();

    } catch (error) {
      // Remove typing indicator
      this.messages = this.messages.filter(msg => msg.id !== 'ai-solution-typing');
      
      console.error('Erreur lors de la génération de la solution IA:', error);
      
      const errorMessage: ChatMessage = {
        id: this.generateMessageId(),
        content: `<div class="bg-red-50 dark:bg-red-900/20 p-3 rounded-lg border border-red-200 dark:border-red-800">
          <h3 class="font-semibold text-red-700 dark:text-red-300 mb-2">Error</h3>
          <p class="text-red-600 dark:text-red-400 text-sm">Unable to generate AI solution for ticket ${ticket.ticket_id || ticket.id}. Please try again later.</p>
        </div>`,
        type: 'bot',
        timestamp: new Date(),
        metadata: {
          intent: 'ERROR',
          backend: true,
          success: false
        }
      };

      this.messages.push(errorMessage);
      this.scrollToBottom();
    }
  }

  /**
   * Handle error
   */
  private handleError(error: any): void {
    console.error('Erreur du chat:', error);
    
    // Remove typing indicator
    this.messages = this.messages.filter(msg => msg.id !== 'typing-indicator');
    this.isLoading = false;
    
    // Force change detection to ensure UI updates
    this.cd.detectChanges();

    const errorMessage: ChatMessage = {
      id: this.generateId(),
      type: 'bot',
      content: `**Une erreur s'est produite**

${error.message || 'Une erreur inattendue s\'est produite'}

**Dépannage :**
- Vérifiez que le serveur backend fonctionne sur le port 8000
- Vérifiez votre connexion Internet
- Essayez de rafraîchir la page
- Contactez le support si le problème persiste`,
      timestamp: new Date(),
      metadata: {
        queryType: 'general',
        backend: false
      }
    };
    
    this.messages.push(errorMessage);
    this.shouldAutoScroll = true;
  }

  /**
   * Handle quick action
   */
  onQuickAction(action: QuickAction): void {
    switch (action.action) {
      case 'search':
        this.currentMessage = 'Rechercher des tickets similaires à : ';
        this.messageInput.nativeElement.focus();
        break;
      case 'stats':
        this.currentMessage = 'Afficher les statistiques de la base équipe';
        this.sendMessage();
        break;
      case 'help':
        this.currentMessage = 'Comment utiliser la recherche de similarité ?';
        this.sendMessage();
        break;
      case 'clear':
        this.clearChat();
        break;
    }
  }

  /**
   * Clear chat
   */
  clearChat(): void {
    this.initializeChat();
    if (this.currentConversation) {
      this.currentConversation.messages = [...this.messages];
    }
  }

  /**
   * Handle input keydown
   */
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  /**
   * Add system message
   */
  private addSystemMessage(content: string): void {
    const systemMessage: ChatMessage = {
      id: this.generateId(),
      type: 'bot',
      content: content,
      timestamp: new Date(),
      metadata: {
        queryType: 'general',
        backend: false
      }
    };
    
    this.messages.push(systemMessage);
    this.shouldAutoScroll = true;
  }

  /**
   * Scroll to bottom
   */
  private scrollToBottom(): void {
    try {
      if (this.chatContainer) {
        const element = this.chatContainer.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    } catch (err) {
      console.warn('Impossible de faire défiler vers le bas:', err);
    }
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Format timestamp
   */
  formatTime(date: Date): string {
    if (!date) return '';
    const now = new Date();
    const messageDate = new Date(date);
    const diffInMs = now.getTime() - messageDate.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInMinutes < 1) {
      return 'À l\'instant';
    } else if (diffInMinutes < 60) {
      return `Il y a ${diffInMinutes} min`;
    } else if (diffInHours < 24) {
      return `Il y a ${diffInHours}h`;
    } else if (diffInDays < 7) {
      return `Il y a ${diffInDays}j`;
    } else {
      return messageDate.toLocaleDateString('fr-FR');
    }
  }

  /**
   * Get session duration
   */
  getSessionDuration(): string {
    const now = new Date();
    const startTime = this.sessionStats.sessionStartTime;
    const diffInMs = now.getTime() - startTime.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInSeconds = Math.floor(diffInMs / 1000);

    if (diffInHours > 0) {
      return `${diffInHours}h ${diffInMinutes % 60}min ${diffInSeconds % 60}s`;
    } else {
      return `${diffInMinutes}min ${diffInSeconds % 60}s`;
    }
  }

  /**
   * Get connection status text for display
   */
  get connectionStatusText(): string {
    if (this.serverStatus !== 'connected') return 'Déconnecté';
    return 'Connecté';
  }

  /**
   * Get CSS class for connection status indicator
   */
  get connectionStatusClass(): string {
    if (this.serverStatus !== 'connected') return 'bg-red-500';
    return 'bg-green-500';
  }

  /**
   * Track by function for ngFor performance
   */
  trackByMessageId(index: number, message: ChatMessage): string {
    return message.id || index.toString();
  }

  /**
   * Convert markdown text to HTML
   */
  private convertMarkdownToHtml(text: string): string {
    if (!text) return '';
    
    return text
      // Headers
      .replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold text-blue-600 dark:text-blue-400 mt-4 mb-2">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold text-blue-600 dark:text-blue-400 mt-6 mb-3">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-6 mb-4">$1</h1>')
      // Bold and Italic
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-blue-700 dark:text-blue-300">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic text-blue-600 dark:text-blue-400">$1</em>')
      // Code blocks with ```
      .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre class="bg-gray-100 dark:bg-gray-800 p-3 rounded-lg border text-sm font-mono mt-2 mb-2 overflow-x-auto"><code class="text-gray-800 dark:text-gray-200">$2</code></pre>')
      // Inline code
      .replace(/`(.*?)`/g, '<code class="bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-1.5 py-0.5 rounded text-sm font-mono">$1</code>')
      // Line breaks
      .replace(/\n/g, '<br>')
      // Simple list items
      .replace(/^- (.*$)/gim, '<li class="ml-4 text-blue-600 dark:text-blue-400 mb-1">• $1</li>')
      // Horizontal rule
      .replace(/^---$/gim, '<hr class="border-blue-200 dark:border-blue-700 my-4">');
  }

  /**
   * Format message content with enhanced markdown-like styling for Tailwind
   */
  formatMessageContent(content: string): string {
    // If content already contains HTML tags, return it as-is (for welcome message and AI solutions)
    if (content.includes('<h1') || content.includes('<p') || content.includes('<ul') || content.includes('<li') || content.includes('<div')) {
      return content;
    }

    // Otherwise, format markdown-style content
    return content
      // Headers with Tailwind classes
      .replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold text-color mt-4 mb-2">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold text-color mt-6 mb-3">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold text-color mt-6 mb-4">$1</h1>')
      // Bold and Italic
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-color">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic text-muted-color">$1</em>')
      // Code
      .replace(/`(.*?)`/g, '<code class="bg-emphasis text-color px-1.5 py-0.5 rounded text-sm font-mono">$1</code>')
      // Line breaks
      .replace(/\n/g, '<br>')
      // Simple list items
      .replace(/^- (.*$)/gim, '<li class="ml-4 text-muted-color">• $1</li>')
      // Horizontal rule
      .replace(/^---$/gim, '<hr class="border-surface my-4">');
  }

  /**
   * Menu action handlers
   */
  exportConversation(): void {
    // TODO: Implement conversation export
    console.log('Export conversation');
  }

  copyConversationLink(): void {
    // TODO: Implement copy conversation link
    console.log('Copy conversation link');
  }

  openSettings(): void {
    // TODO: Implement settings dialog
    console.log('Open settings');
  }

  showShortcuts(): void {
    // TODO: Implement shortcuts dialog
    console.log('Show shortcuts');
  }

  showAbout(): void {
    // TODO: Implement about dialog
    console.log('Show about');
  }

  loadSessionStats() {
    const savedStats = localStorage.getItem('chatSessionStats');
    if (savedStats) {
      this.sessionStats = JSON.parse(savedStats);
      this.sessionStats.sessionStartTime = new Date(this.sessionStats.sessionStartTime);
    }
  }

  saveSessionStats() {
    localStorage.setItem('chatSessionStats', JSON.stringify(this.sessionStats));
  }

  updateSessionStats(action: string) {
    switch (action) {
      case 'message':
        this.sessionStats.messagesSent++;
        break;
      case 'search_performed':
        this.sessionStats.searchesPerformed++;
        break;
    }
    this.saveSessionStats();
  }

  addRecentSearch(query: string) {
    const search = {
      query: query,
      timestamp: new Date()
    };
    this.recentSearches.unshift(search);
    
    // Keep only last 10 searches
    if (this.recentSearches.length > 10) {
      this.recentSearches = this.recentSearches.slice(0, 10);
    }
    
    // Save to localStorage
    localStorage.setItem('recentSearches', JSON.stringify(this.recentSearches));
  }

  loadRecentSearches() {
    const saved = localStorage.getItem('recentSearches');
    if (saved) {
      this.recentSearches = JSON.parse(saved);
      // Convert timestamp strings back to Date objects
      this.recentSearches.forEach(search => {
        search.timestamp = new Date(search.timestamp);
      });
    }
  }

  /**
   * Check if the user has sent any messages in the current conversation
   */
  public hasUserSentMessages(): boolean {
    return this.messages.some(m => m.type === 'user');
  }

  // --- Helper functions for dynamic styling ---

  public getScoreClass(score: number): string {
    if (score >= 0.8) {
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    } else if (score >= 0.5) {
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    } else {
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    }
  }

  public getStatusIcon(status: string): string {
    if (!status) return 'pi-question-circle';
    const lowerStatus = status.toLowerCase();

    if (lowerStatus.includes('discarded') || lowerStatus.includes('cancelled')) {
      return 'pi pi-times-circle text-red-500';
    }
    if (lowerStatus.includes('resolved') || lowerStatus.includes('closed')) {
      return 'pi pi-check-circle text-green-500';
    }
    if (lowerStatus.includes('in progress') || lowerStatus.includes('open')) {
      return 'pi pi-spin pi-spinner text-blue-500';
    }
    return 'pi pi-info-circle text-gray-500';
  }

  async generateAISolutions() {
    if (!this.currentMessage?.trim() || this.isLoading) {
      return;
    }

    const userMessage = this.currentMessage.trim();
    this.isLoading = true;

    // Add user message to chat
    const userChatMessage: ChatMessage = {
      id: this.generateMessageId(),
      content: userMessage,
      type: 'user',
      timestamp: new Date(),
      metadata: {
        intent: 'SOLUTION_REQUEST'
      }
    };

    this.messages.push(userChatMessage);
    this.currentMessage = '';

    // Show typing indicator
    const typingMessage: ChatMessage = {
      id: 'typing-indicator',
      content: 'L\'assistant génère des solutions IA...',
      type: 'bot',
      timestamp: new Date(),
      isTyping: true,
      metadata: {
        intent: 'typing'
      }
    };
    this.messages.push(typingMessage);

    try {
      const solutionRequest: SolutionRequest = {
        query: userMessage,
        top_k: 5
      };

      const response = await this.chatApiService.getSolutionRecommendations(solutionRequest);
      this.handleSolutionResponse(response, userMessage);

    } catch (error) {
      console.error('Error generating AI solutions:', error);
      this.handleError('Erreur lors de la génération des solutions IA. Veuillez réessayer.');
    } finally {
      this.isLoading = false;
      // Remove typing indicator
      this.messages = this.messages.filter(msg => msg.id !== 'typing-indicator');
      this.scrollToBottom();
    }
  }

  private handleSolutionResponse(response: SolutionResponse, originalQuery: string) {
    let botContent = `🤖 **Solutions IA générées pour votre problème** :\n\n`;

    if (response.ai_enhanced_solutions && response.ai_enhanced_solutions.length > 0) {
      botContent += `## Solutions Recommandées\n\n`;
      response.ai_enhanced_solutions.forEach((solution, index) => {
        botContent += `### Solution ${index + 1}\n`;
        botContent += `${solution.content || solution.description || 'Solution disponible'}\n\n`;
      });
    }

    if (response.implementation_descriptions && response.implementation_descriptions.length > 0) {
      botContent += `## Descriptions d'Implémentation\n\n`;
      response.implementation_descriptions.forEach((impl, index) => {
        botContent += `**Ticket ${impl.ticket_id || `#${index + 1}`}** :\n`;
        botContent += `${impl.description || impl.content || 'Description disponible'}\n\n`;
      });
    }

    if (response.expert_recommendations && response.expert_recommendations.length > 0) {
      botContent += `## 👨‍💻 Recommended Experts\n\n`;
      response.expert_recommendations.forEach((rec, index) => {
        botContent += `**Recommandation ${index + 1}** :\n`;
        botContent += `${rec.content || rec.description || 'Recommandation disponible'}\n\n`;
      });
    }

    botContent += `\n **Statistiques** : ${response.resolved_tickets_found} tickets résolus analysés\n`;
    botContent += `⏱️ Solutions générées par IA basées sur l'historique des résolutions`;

    const botMessage: ChatMessage = {
      id: this.generateMessageId(),
      content: botContent,
      type: 'bot',
      timestamp: new Date(),
      metadata: {
        intent: 'SOLUTION_RESPONSE',
        backend: true,
        success: true,
        processingTime: Date.now()
      }
    };

    this.messages.push(botMessage);
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async searchTickets(userMessage: ChatMessage) {
    // Store the message for AI solution generation
    this.lastUserMessage = userMessage.content;

    try {
      const searchRequest: SearchRequest = {
        query: userMessage.content,
        top_k: 5,
        search_type: 'similarity'
      };

      // Get the full chatbot response instead of converting to SearchResponse
      const chatResponse = await firstValueFrom(
        this.chatApiService.searchTickets(searchRequest).pipe(
          map(searchResponse => {
            // Extract the original chatbot response from the console log
            // The searchResponse is already transformed, but we need the original
            return {
              response: searchResponse.message,
              intent: 'direct_similarity',
              suggestions: ['Voir plus de détails', 'Rechercher d\'autres solutions', 'Obtenir des recommandations IA'],
              search_results: searchResponse.results || [],
              conversation_state: 'direct_similarity',
              session_id: searchResponse.metadata?.session_id || 'unknown',
              timestamp: new Date().toISOString(),
              success: searchResponse.status === 'success',
              metadata: searchResponse.metadata || {}
            };
          })
        )
      );

      await this.handleBotResponse(chatResponse);

    } catch (error) {
      console.error('Error searching tickets:', error);
      
      const errorMessage: ChatMessage = {
        id: this.generateMessageId(),
        content: 'Désolé, une erreur est survenue lors de la recherche. Veuillez réessayer.',
        type: 'bot',
        timestamp: new Date(),
        metadata: {
          intent: 'error',
          success: false
        }
      };

      this.messages.push(errorMessage);
    }

    this.scrollToBottom();
  }

  /**
   * Get menu items for conversation context menu
   */
  getConversationMenuItems(conversation: ChatConversation): MenuItem[] {
    return [
      {
        label: 'Renommer',
        icon: 'pi pi-pencil',
        command: () => this.renameConversation(conversation)
      },
      {
        label: 'Dupliquer',
        icon: 'pi pi-copy',
        command: () => this.duplicateConversation(conversation)
      },
      { separator: true },
      {
        label: 'Supprimer',
        icon: 'pi pi-trash',
        styleClass: 'text-red-500',
        command: () => this.deleteConversation(conversation)
      }
    ];
  }

  /**
   * Get ticket ID from result object
   */
  getTicketId(result: any): string {
    return result.ticket_id || result.id || result.ticketId || '#N/A';
  }

  /**
   * Get similarity score from result object
   */
  getResultScore(result: any): number {
    return result.score || result.similarity || result.confidence || 0;
  }

  /**
   * Rename a conversation
   */
  private renameConversation(conversation: ChatConversation): void {
    // Implementation for renaming conversation
    console.log('Rename conversation:', conversation);
  }

  /**
   * Duplicate a conversation
   */
  private duplicateConversation(conversation: ChatConversation): void {
    // Implementation for duplicating conversation
    console.log('Duplicate conversation:', conversation);
  }

  /**
   * Delete a conversation
   */
  private deleteConversation(conversation: ChatConversation): void {
    // Implementation for deleting conversation
    const index = this.conversations.findIndex(c => c.id === conversation.id);
    if (index > -1) {
      this.conversations.splice(index, 1);
      if (this.currentConversation?.id === conversation.id) {
        this.currentConversation = this.conversations.length > 0 ? this.conversations[0] : null;
      }
    }
  }
}
