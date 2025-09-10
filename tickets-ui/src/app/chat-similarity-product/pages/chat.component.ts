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
    { label: 'All', value: 'all' },
    { label: 'Recent', value: 'recent' },
    { label: 'Favorites', value: 'favorites' }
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
        label: 'Export conversation',
        icon: 'pi pi-download',
        command: () => this.exportConversation()
      },
      {
        label: 'Copy link',
        icon: 'pi pi-link',
        command: () => this.copyConversationLink()
      },
      { separator: true },
      {
        label: 'Clear conversation',
        icon: 'pi pi-trash',
        command: () => this.clearChat()
      }
    ];

    this.settingsMenuItems = [
      {
        label: 'Preferences',
        icon: 'pi pi-cog',
        command: () => this.openSettings()
      },
      {
        label: 'Keyboard shortcuts',
        icon: 'pi pi-keyboard',
        command: () => this.showShortcuts()
      },
      { separator: true },
      {
        label: 'About',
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
   * Get welcome message content for Products
   */
  private getWelcomeMessage(): string {
    return `**Welcome to Product Issues AI Assistant!**

I help you find solutions using Jira product issue analysis:

**Smart Search**: Find similar issues  
**AI Solutions**: Generate personalized solutions from resolution history

Simply describe your technical problem and I'll provide similar issues with AI-generated solutions!

**Examples**: "API ReplaceCard invalid method" • "Card activation failed" • "Payment processing error"`;
  }

  private subscribeToConnectionStatus(): void {
    this.chatApiService.isConnected$
      .pipe(takeUntil(this.destroy$))
      .subscribe(connected => {
        this.backendStatus.connected = connected;
        this.cd.detectChanges();
      });
  }

  private checkBackendStatus(): void {
    this.chatApiService.checkBackendHealth()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.backendHealth = response;
          
          // Detailed status extraction
          if (response.components) {
            this.backendStatus.neo4j = response.components.neo4j?.connected || false;
            this.backendStatus.qdrant = response.components.qdrant?.connected || false;
          }
          
          this.backendStatus.totalTickets = response.total_tickets || 0;
          this.sessionStats.totalTickets = this.backendStatus.totalTickets;
          
          // Determine overall server status
          const healthyServices = response.services?.filter((s: any) => s.status === 'healthy').length || 0;
          const totalServices = response.services?.length || 1;
          const healthRatio = healthyServices / totalServices;
          
          if (healthRatio >= 0.8) {
            this.serverStatus = 'connected';
          } else if (healthRatio >= 0.5) {
            this.serverStatus = 'disconnected';
          } else {
            this.serverStatus = 'checking';
          }
          
          if (this.serverStatus === 'connected') {
            if (healthRatio === 1.0) {
              // Message removed - no longer displaying system operational status
            } else {
              const unhealthyServices = response.services?.filter((s: any) => s.status === 'unhealthy').map((s: any) => s.service).join(', ') || '';
              this.addSystemMessage(`Partial functionality: ${unhealthyServices} unavailable`);
            }
          } else {
            this.addSystemMessage(`Critical issues detected`);
          }
        },
        error: (error: any) => {
          console.error('Health check failed:', error);
          this.serverStatus = 'disconnected';
          this.backendStatus.connected = false;
          this.cd.detectChanges();
        }
      });
  }

  private loadConversations(): void {
    // Load from localStorage or initialize empty
    const saved = localStorage.getItem('product-chat-conversations');
    if (saved) {
      try {
        this.conversations = JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to load saved conversations');
        this.conversations = [];
      }
    }
    
    // Create default conversation if none exist
    if (this.conversations.length === 0) {
      this.createNewConversation();
    }
  }

  createNewConversation(): void {
    const newConversation: ChatConversation = {
      id: this.generateId(),
      title: 'New Product Issues Chat',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true
    };
    
    this.conversations.unshift(newConversation);
    this.currentConversation = newConversation;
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

  getLastMessage(conversation: ChatConversation): string {
    const lastMessage = conversation.messages[conversation.messages.length - 1];
    if (!lastMessage) return 'No messages yet';
    
    // Strip HTML tags for preview
    const content = lastMessage.content.replace(/<[^>]*>/g, '');
    return content.length > 50 ? content.substring(0, 50) + '...' : content;
  }

  sendMessage(): void {
    const message = this.currentMessage.trim();
    if (!message || this.isLoading) return;

    this.lastUserMessage = message;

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
    this.chatApiService.sendChatMessageWithDatabase(message, 'tickets_products', this.currentConversation?.id || 'default')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => this.handleBotResponse(response),
        error: (error) => this.handleError(error)
      });
  }

  /**
   * Handle bot response
   */
  private async handleBotResponse(response: any) {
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
      this.handleError(new Error('Invalid server response'));
    }
  }

  /**
   * Handle error
   */
  private handleError(error: any): void {
    console.error('Chat error:', error);
    
    // Remove typing indicator
    this.messages = this.messages.filter(msg => msg.id !== 'typing-indicator');
    this.isLoading = false;

    const errorMessage: ChatMessage = {
      id: this.generateId(),
      type: 'bot',
      content: `**An error occurred**

${error.message || 'An unexpected error occurred'}

**Troubleshooting:**
- Check that the backend server is running on port 8000
- Check your internet connection
- Try refreshing the page
- Contact support if the issue persists`,
      timestamp: new Date(),
      metadata: {
        queryType: 'general',
        backend: false
      }
    };
    
    this.messages.push(errorMessage);
    this.shouldAutoScroll = true;
  }

  onQuickAction(action: QuickAction): void {
    this.currentMessage = action.label || '';
    setTimeout(() => this.sendMessage(), 100);
  }

  clearChat(): void {
    this.messages = [];
    this.initializeChat();
    this.currentMessage = '';
    this.isLoading = false;
    this.cd.detectChanges();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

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
    this.cd.detectChanges();
  }

  private scrollToBottom(): void {
    try {
      setTimeout(() => {
        if (this.chatContainer && this.chatContainer.nativeElement) {
          this.chatContainer.nativeElement.scrollTop = this.chatContainer.nativeElement.scrollHeight;
        }
      }, 100);
    } catch (err) {
      console.warn('Scroll to bottom failed:', err);
    }
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  formatTime(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(date);
  }

  getSessionDuration(): string {
    const now = new Date();
    const diffMs = now.getTime() - this.sessionStartTime.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffHours > 0) {
      return `${diffHours}h ${diffMins % 60}m`;
    }
    return `${diffMins}m`;
  }

  get connectionStatusText(): string {
    switch (this.serverStatus) {
      case 'connected': return 'Connected';
      case 'disconnected': return 'Disconnected';
      case 'checking': return 'Checking...';
      default: return 'Unknown';
    }
  }

  get connectionStatusClass(): string {
    switch (this.serverStatus) {
      case 'connected': return 'text-green-600';
      case 'disconnected': return 'text-red-600';
      case 'checking': return 'text-yellow-600';
      default: return 'text-gray-600';
    }
  }

  trackByMessageId(index: number, message: ChatMessage): string {
    return message.id;
  }

  formatMessageContent(content: string): string {
    // Simple markdown-like formatting
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code class="bg-gray-100 dark:bg-gray-800 px-1 rounded">$1</code>')
      .replace(/\n/g, '<br>');
  }

  exportConversation(): void {
    // Implementation for exporting conversation
  }

  copyConversationLink(): void {
    // Implementation for copying conversation link
  }

  openSettings(): void {
    // Implementation for opening settings
  }

  showShortcuts(): void {
    // Implementation for showing shortcuts
  }

  showAbout(): void {
    // Implementation for showing about dialog
  }

  loadSessionStats() {
    const saved = localStorage.getItem('product-chat-session-stats');
    if (saved) {
      try {
        this.sessionStats = { ...this.sessionStats, ...JSON.parse(saved) };
      } catch (e) {
        console.warn('Failed to load session stats');
      }
    }
  }

  saveSessionStats() {
    localStorage.setItem('product-chat-session-stats', JSON.stringify(this.sessionStats));
  }

  updateSessionStats(action: string) {
    switch (action) {
      case 'message_sent':
        this.sessionStats.messagesSent++;
        break;
      case 'search_performed':
        this.sessionStats.searchesPerformed++;
        break;
    }
    this.saveSessionStats();
  }

  addRecentSearch(query: string) {
    // Remove if already exists
    this.recentSearches = this.recentSearches.filter(s => s.query !== query);
    
    // Add to beginning
    this.recentSearches.unshift({
      query: query,
      timestamp: new Date()
    });
    
    // Keep only last 10
    this.recentSearches = this.recentSearches.slice(0, 10);
    
    // Save to localStorage
    localStorage.setItem('product-chat-recent-searches', JSON.stringify(this.recentSearches));
  }

  loadRecentSearches() {
    const saved = localStorage.getItem('product-chat-recent-searches');
    if (saved) {
      try {
        this.recentSearches = JSON.parse(saved);
        // Convert string dates back to Date objects
        this.recentSearches = this.recentSearches.map(s => ({
          ...s,
          timestamp: new Date(s.timestamp)
        }));
      } catch (e) {
        console.warn('Failed to load recent searches');
        this.recentSearches = [];
      }
    }
  }

  public hasUserSentMessages(): boolean {
    return this.messages.some(msg => msg.type === 'user');
  }

  public getScoreClass(score: number): string {
    if (score >= 0.8) return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    if (score >= 0.6) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
  }

  public getStatusIcon(status: string): string {
    switch (status?.toLowerCase()) {
      case 'resolved':
      case 'closed':
      case 'done':
        return 'Available';
      case 'in progress':
      case 'open':
        return 'In Progress';
      case 'blocked':
        return 'Unavailable';
      default:
        return 'Unknown';
    }
  }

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

  getTicketId(result: any): string {
    // Debug log to see the actual structure
    console.log('Result object for getTicketId:', result);
    
    // Check different possible fields for Issue Key (based on CSV structure)
    // The CSV has "Issue key" column with values like PLUTISS-18357
    const issueKey = result['Issue key'] || result.issueKey || result.issue_key || 
                     result.ticket_id || result.id || result.key;
    
    // If still no key found, try to extract from metadata
    if (!issueKey && result.metadata) {
      const metadataKey = result.metadata['Issue key'] || result.metadata.issueKey || 
                         result.metadata.issue_key || result.metadata.ticket_id || 
                         result.metadata.id || result.metadata.key;
      if (metadataKey) return metadataKey;
    }
    
    // Return the found key or fallback
    return issueKey || 'Unknown Issue Key';
  }

  getResultScore(result: any): number {
    return result.similarity_score || result.similarity || result.score || 0;
  }

  private renameConversation(conversation: ChatConversation): void {
    const newTitle = prompt('Nouveau nom de conversation:', conversation.title);
    if (newTitle && newTitle.trim()) {
      conversation.title = newTitle.trim();
      // Optionally save to backend
    }
  }

  private duplicateConversation(conversation: ChatConversation): void {
    const newConversation: ChatConversation = {
      ...conversation,
      id: this.generateId(),
      title: `${conversation.title} (Copie)`,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.conversations.unshift(newConversation);
  }

  private deleteConversation(conversation: ChatConversation): void {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette conversation ?')) {
      this.conversations = this.conversations.filter(c => c.id !== conversation.id);
      if (this.currentConversation?.id === conversation.id) {
        this.currentConversation = this.conversations[0] || null;
        if (this.currentConversation) {
          this.selectConversation(this.currentConversation);
        } else {
          this.createNewConversation();
        }
      }
    }
  }
}
