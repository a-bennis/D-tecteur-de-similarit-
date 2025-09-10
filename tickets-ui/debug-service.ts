import { environment } from './src/environments/environment';
import { ChatApiService } from './src/app/core/services/chat-api.service';

console.log('🔍 Debugging Angular Service Configuration');
console.log(' Environment:', environment);
console.log('🌐 API URL:', environment.apiUrl);

// Check if baseUrl is correctly set
const tempService = new (class extends ChatApiService {
  getBaseUrl() {
    return (this as any).baseUrl;
  }
})({} as any);

console.log('🔗 Service Base URL:', tempService.getBaseUrl());

// Test URL construction
const healthUrl = `${environment.apiUrl}/health`;
console.log('🏥 Health Check URL:', healthUrl);

console.log(' Diagnosis complete'); 