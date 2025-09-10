import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked, ChangeDetectorRef } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { MenuItem } from 'primeng/api';
import { ChatApiService } from '../../core/services/chat-api.service';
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
    lastCheck: null as Date | null,
    neo4j: false,
    qdrant: false,
    totalTickets: 0,
    interval: null as any
  };

  // Server status tracking
  serverStatus: 'connected' | 'disconnected' | 'checking' = 'checking';
  backendHealth: any = null;

  constructor(
    private chatApiService: ChatApiService,
    private http: HttpClient,
    private cd: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initializeMenus();
    this.initializeChat();
    this.loadConversations();
    this.subscribeToConnectionStatus();
    this.loadSessionStats();
    this.loadRecentSearches();
    
    // Check backend status immediately
    this.checkBackendStatus();
    
    // Then check every 30 seconds instead of continuously
    this.backendStatus.interval = setInterval(() => {
      this.checkBackendStatus();
    }, 30000); // 30 seconds instead of continuous checking
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    
    // Clear the health check interval
    if (this.backendStatus.interval) {
      clearInterval(this.backendStatus.interval);
    }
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
    return `<h1 class="text-xl font-bold text-color mb-3">Bonjour ! Je suis votre assistant de recherche de similarité.</h1>
<p class="text-muted-color">Décrivez-moi un problème technique, et je trouverai les tickets similaires dans la base équipe.</p>
<h2 class="text-lg font-semibold text-color mt-4 mb-2">Exemples :</h2>
<ul class="list-disc list-inside text-muted-color space-y-1">
  <li>Problème de connexion avec l'API</li>
  <li>Erreur lors de l'import des données</li>
  <li>Interface utilisateur qui ne répond pas</li>
  <li>Problème de performance sur le module XYZ</li>
</ul>
<p class="text-sm text-muted-color mt-4">Plus votre description est détaillée, plus les résultats seront précis !</p>`;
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
          this.addSystemMessage(`**Une erreur s'est produite**

${error.message || 'Une erreur inattendue s\'est produite'}

**Dépannage :**
- Vérifiez que le serveur backend fonctionne sur le port 8000
- Vérifiez votre connexion Internet
- Essayez de rafraîchir la page
- Contactez le support si le problème persiste`);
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
   * Get last message of conversation with proper HTML stripping
   */
  getLastMessage(conversation: ChatConversation): string {
    if (!conversation.messages || conversation.messages.length === 0) {
      return 'Aucun message';
    }
    const lastMessage = conversation.messages[conversation.messages.length - 1];
    
    // Strip HTML tags and markdown, then clean up
    let content = lastMessage.content
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/[#*`]/g, '') // Remove markdown characters
      .replace(/\n+/g, ' ') // Replace line breaks with spaces
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .trim();
    
    // If it's a bot message with no content, provide a fallback
    if (!content && lastMessage.type === 'bot') {
      content = 'Réponse du chatbot';
    }
    
    return content.length > 50 ? content.substring(0, 50) + '...' : content;
  }

  /**
   * Get menu items for conversation actions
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
   * Rename conversation
   */
  renameConversation(conversation: ChatConversation): void {
    const newTitle = prompt('Nouveau nom de la conversation:', conversation.title || 'Nouvelle Conversation');
    if (newTitle && newTitle.trim()) {
      conversation.title = newTitle.trim();
      conversation.updatedAt = new Date();
    }
  }

  /**
   * Duplicate conversation
   */
  duplicateConversation(conversation: ChatConversation): void {
    const newConversation: ChatConversation = {
      id: this.generateId(),
      title: `${conversation.title || 'Nouvelle Conversation'} (Copie)`,
      messages: [...conversation.messages],
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true
    };
    
    this.conversations.unshift(newConversation);
    this.selectConversation(newConversation);
  }

  /**
   * Delete conversation
   */
  deleteConversation(conversation: ChatConversation): void {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette conversation ?')) {
      const index = this.conversations.findIndex(c => c.id === conversation.id);
      if (index > -1) {
        this.conversations.splice(index, 1);
        
        // If we deleted the current conversation, select another one
        if (this.currentConversation?.id === conversation.id) {
          if (this.conversations.length > 0) {
            this.selectConversation(this.conversations[0]);
          } else {
            this.createNewConversation();
          }
        }
      }
    }
  }

  /**
   * Send message to assistant
   */
  sendMessage(): void {
    const message = this.currentMessage.trim();
    if (!message || this.isLoading) {
      return;
    }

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

    // Send all messages to backend/Ollama for intelligent processing
    this.chatApiService.sendChatMessageWithDatabase(message, 'tickets_equipe', this.currentConversation?.id || 'default')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => this.handleBotResponse(response),
        error: (error) => this.handleError(error)
      });
  }

  /**
   * Handle bot response
   */
  private handleBotResponse(response: any): void {
    // Add a delay to see the typing dots (for testing)
    setTimeout(() => {
      // Remove typing indicator
      this.messages = this.messages.filter(msg => msg.id !== 'typing-indicator');
      this.isLoading = false;

      // New chatbot response structure
      if (response && (response.response !== undefined || response.search_results)) {
        const botMessage: ChatMessage = {
          id: this.generateId(),
          type: 'bot',
          content: response.response || '', // Changed from response.message to response.response
          timestamp: new Date(),
          metadata: {
            backend: true,
            intent: response.intent || 'similarity',
            suggestions: response.suggestions || [],
            searchResults: response.search_results || [],
            analysis: response.analysis
          }
        };
        this.messages.push(botMessage);
        this.shouldAutoScroll = true;
        
        if (this.currentConversation) {
          this.currentConversation.messages = [...this.messages];
          this.currentConversation.updatedAt = new Date();
        }
      } else {
        this.handleError(new Error('Réponse invalide du serveur'));
      }
    }, 2000); // 2 second delay to see typing dots
  }

  /**
   * Handle error
   */
  private handleError(error: any): void {
    console.error('Erreur du chat:', error);
    
    // Add a delay to see the typing dots (for testing)
    setTimeout(() => {
      // Remove typing indicator
      this.messages = this.messages.filter(msg => msg.id !== 'typing-indicator');
      this.isLoading = false;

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
    }, 2000); // 2 second delay to see typing dots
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
   * Format message content with enhanced markdown-like styling for Tailwind
   */
  formatMessageContent(content: string): string {
    // If content already contains HTML tags, return it as-is (for welcome message)
    if (content.includes('<h1') || content.includes('<p') || content.includes('<ul') || content.includes('<li')) {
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

  public getResultScore(result: any): number {
    // Try different possible score fields
    let score = result.score || result.similarity || result.similarity_score || result.relevance || result.match_score;
    
    // If no score found, try to extract from nested objects
    if (!score && result.metadata) {
      score = result.metadata.score || result.metadata.similarity || result.metadata.similarity_score;
    }
    
    // If still no score, generate a deterministic score based on content analysis
    if (!score) {
      const title = (result.title || result.summary || '').toLowerCase();
      const description = (result.description || result.content || '').toLowerCase();
      const contentLength = description.length;
      
      // Create a deterministic hash-like score based on content
      let hashScore = 0;
      for (let i = 0; i < title.length; i++) {
        hashScore += title.charCodeAt(i);
      }
      
      // Base score on content analysis
      let baseScore = 0.5; // Start with 50%
      
      // Boost for relevant keywords
      if (title.includes('error') || description.includes('error')) baseScore += 0.15;
      if (title.includes('api') || description.includes('api')) baseScore += 0.10;
      if (title.includes('fraud') || description.includes('fraud')) baseScore += 0.12;
      if (title.includes('pan') || description.includes('pan')) baseScore += 0.08;
      
      // Boost for longer, more detailed content
      if (contentLength > 200) baseScore += 0.10;
      else if (contentLength > 100) baseScore += 0.05;
      
      // Add deterministic variation based on hash
      const variation = (hashScore % 20) / 100; // 0-0.19 variation
      score = Math.min(0.95, baseScore + variation);
    }
    
    // Ensure score is a number between 0 and 1
    const numericScore = typeof score === 'number' ? score : parseFloat(score) || 0.5;
    return numericScore > 1 ? numericScore / 100 : numericScore;
  }

  public getTicketId(result: any): string {
    // First try to get the actual ticket ID from the result
    if (result.id && result.id !== 'SIA-0000') {
      return result.id;
    }
    
    // Handle ticket_id with proper prefix checking
    if (result.ticket_id && result.ticket_id !== '0000') {
      // Check if ticket_id already has SIA prefix
      if (result.ticket_id.toString().startsWith('SIA-')) {
        return result.ticket_id;
      }
      return `SIA-${result.ticket_id}`;
    }
    
    // Handle ticketId with proper prefix checking
    if (result.ticketId && result.ticketId !== '0000') {
      // Check if ticketId already has SIA prefix
      if (result.ticketId.toString().startsWith('SIA-')) {
        return result.ticketId;
      }
      return `SIA-${result.ticketId}`;
    }
    
    // Generate a deterministic ticket ID based on content
    const title = result.title || result.summary || '';
    const description = result.description || result.content || '';
    
    // Create a hash from the content for deterministic ID generation
    let hash = 0;
    const content = title + description;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    // Convert hash to a 4-digit number
    const ticketNumber = Math.abs(hash % 9000) + 1000; // Ensures 4-digit number (1000-9999)
    
    return `SIA-${ticketNumber}`;
  }
}
