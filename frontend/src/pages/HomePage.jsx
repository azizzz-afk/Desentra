import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { ScrollArea } from "../components/ui/scroll-area";
import { Send, MessageCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const HomePage = () => {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Hello! I'm DESENTRA's AI assistant. How can I help you today? / Halo! Saya asisten AI DESENTRA. Bagaimana saya bisa membantu Anda hari ini?"
    }
  ]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    // Generate session ID on mount
    setSessionId(`session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  }, []);

  useEffect(() => {
    // Auto-scroll to bottom when messages change
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input.trim();
    setInput("");

    // Add user message to chat
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setLoading(true);

    try {
      const response = await axios.post(`${API}/chat`, {
        message: userMessage,
        session_id: sessionId
      });

      // Add AI response
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: response.data.response }
      ]);
    } catch (error) {
      console.error("Chat error:", error);
      toast.error("Failed to get response. Please try again.");
      
      setMessages(prev => [
        ...prev,
        { 
          role: "assistant", 
          content: "Sorry, I'm having trouble connecting. Please try again." 
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      {/* Header */}
      <header className="backdrop-blur-md bg-white/10 border-b border-white/20 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>DESENTRA</h1>
                <p className="text-white/80 text-sm">AI FAQ Assistant</p>
              </div>
            </div>
            <a href="/admin">
              <Button 
                variant="outline" 
                className="bg-white/20 backdrop-blur-sm border-white/30 text-white hover:bg-white/30"
                data-testid="admin-login-link"
              >
                Admin Login
              </Button>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-12 max-w-5xl">
        <Card className="shadow-2xl border-0 backdrop-blur-xl bg-white/95" data-testid="chat-container">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-indigo-50 pb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-white" />
              </div>
              <CardTitle className="text-2xl" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                Chat with AI Assistant
              </CardTitle>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {/* Messages Area */}
            <ScrollArea className="h-[500px] px-6 py-6" ref={scrollRef}>
              <div className="space-y-6">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    data-testid={`message-${msg.role}-${idx}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-5 py-3 shadow-md ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-br from-purple-500 to-indigo-600 text-white'
                          : 'bg-gradient-to-br from-gray-100 to-gray-200 text-gray-900'
                      }`}
                      style={{
                        boxShadow: msg.role === 'user' 
                          ? '0 4px 14px rgba(109, 40, 217, 0.3)' 
                          : '0 2px 8px rgba(0, 0, 0, 0.08)'
                      }}
                    >
                      <p className="leading-relaxed" style={{ whiteSpace: 'pre-wrap' }}>
                        {msg.content}
                      </p>
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start" data-testid="loading-indicator">
                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl px-5 py-3 shadow-md">
                      <div className="flex gap-2">
                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input Area */}
            <div className="border-t bg-gray-50/50 p-6">
              <div className="flex gap-3">
                <Input
                  placeholder="Ask anything about DESENTRA..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  disabled={loading}
                  className="flex-1 h-12 rounded-xl border-gray-300 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  data-testid="chat-input"
                />
                <Button
                  onClick={handleSend}
                  disabled={loading || !input.trim()}
                  className="h-12 px-6 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 shadow-lg"
                  data-testid="send-button"
                >
                  <Send className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Info Section */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="backdrop-blur-xl bg-white/90 border-0 shadow-xl" data-testid="info-card-vision">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Our Vision</h3>
              <p className="text-gray-600 text-sm">Building a transparent, technology-driven governance for the future</p>
            </CardContent>
          </Card>
          
          <Card className="backdrop-blur-xl bg-white/90 border-0 shadow-xl" data-testid="info-card-innovation">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Innovation First</h3>
              <p className="text-gray-600 text-sm">Leveraging digital solutions to solve civic challenges</p>
            </CardContent>
          </Card>
          
          <Card className="backdrop-blur-xl bg-white/90 border-0 shadow-xl" data-testid="info-card-engagement">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Civic Engagement</h3>
              <p className="text-gray-600 text-sm">Empowering citizens through active participation</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
