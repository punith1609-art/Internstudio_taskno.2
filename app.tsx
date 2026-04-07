import { useState, useRef, useEffect } from "react";
import { Send, Mic, MessageSquare, Clock, Globe, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ChatMessage } from "./components/ChatMessage";
import { TypingIndicator } from "./components/TypingIndicator";
import { QuickActions } from "./components/QuickActions";
import { EscalationCard } from "./components/EscalationCard";
import { ChatHistory } from "./components/ChatHistory";
import { ImageWithFallback } from "./components/figma/ImageWithFallback";

interface Message {
  id: number;
  text: string;
  isBot: boolean;
  timestamp: string;
}

function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      text: "Hello! I'm AIRA, your AI Support Assistant. How can I help you today?",
      isBot: true,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showEscalation, setShowEscalation] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const [conversationContext, setConversationContext] = useState<string>("");
  const [showChatHistory, setShowChatHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, showEscalation]);

  const getBotResponse = (userMessage: string, context: string): string => {
    const lowerMessage = userMessage.toLowerCase();
    
    // Track order context
    if (lowerMessage.includes("track") || lowerMessage.includes("order")) {
      setConversationContext("tracking");
      return "I can help you track your order! Please provide your order number (e.g., ORD-12345), and I'll look it up for you right away.";
    } 
    
    if (context === "tracking") {
      if (lowerMessage.match(/ord|#|\d{5}/)) {
        setConversationContext("");
        return `Great! I found your order ${userMessage}. It's currently in transit and expected to arrive on ${new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toLocaleDateString()}. Would you like tracking updates sent to your email?`;
      }
    }
    
    // Product info context
    if (lowerMessage.includes("product") || lowerMessage.includes("info") || lowerMessage.includes("information")) {
      setConversationContext("product");
      return "I'd be happy to provide product information! Which product are you interested in? You can tell me the product name or category.";
    }
    
    if (context === "product") {
      setConversationContext("");
      return `Excellent choice! Our ${userMessage} is one of our most popular items. It features premium quality, comes with a 1-year warranty, and has a 4.8/5 star rating. Would you like to know about pricing, availability, or specifications?`;
    }
    
    // Troubleshooting context
    if (lowerMessage.includes("troubleshoot") || lowerMessage.includes("problem") || lowerMessage.includes("issue") || lowerMessage.includes("help") || lowerMessage.includes("not working")) {
      setConversationContext("troubleshooting");
      return "I'm here to help troubleshoot! Can you describe the issue you're experiencing? For example, is it a technical problem, delivery issue, or product concern?";
    }
    
    if (context === "troubleshooting") {
      return "I understand that can be frustrating. Let me help you resolve this. Have you tried restarting the device or checking the connection? If the issue persists, I can escalate this to our technical support team.";
    }
    
    // Refund/return context
    if (lowerMessage.includes("refund") || lowerMessage.includes("return") || lowerMessage.includes("money back")) {
      setConversationContext("refund");
      return "Our refund policy allows returns within 30 days of purchase for a full refund. Do you have your order number handy? I can start the return process for you.";
    }
    
    if (context === "refund") {
      setConversationContext("");
      return "Perfect! I've initiated your return request. You'll receive a prepaid shipping label via email within 24 hours. Once we receive the item, your refund will be processed within 5-7 business days. Is there anything else I can help with?";
    }
    
    // Human agent escalation
    if (lowerMessage.includes("human") || lowerMessage.includes("agent") || lowerMessage.includes("person") || lowerMessage.includes("representative")) {
      return "talk_to_human";
    }
    
    // Greetings
    if (lowerMessage.match(/^(hi|hello|hey|good morning|good evening|good afternoon)/)) {
      return "Hello! Great to hear from you! I'm AIRA, and I'm here to make your experience smooth and effortless. What can I assist you with today?";
    }
    
    // Thanks
    if (lowerMessage.includes("thank") || lowerMessage.includes("thanks")) {
      return "You're very welcome! I'm always here to help. Is there anything else you'd like assistance with today?";
    }
    
    // Yes/No responses
    if (lowerMessage.match(/^(yes|yeah|yep|sure|okay|ok)$/)) {
      return "Great! I'm processing that for you now. What else would you like to know?";
    }
    
    if (lowerMessage.match(/^(no|nope|not really)$/)) {
      return "No problem! If you need anything else, just let me know. I'm here to help!";
    }
    
    // Pricing questions
    if (lowerMessage.includes("price") || lowerMessage.includes("cost") || lowerMessage.includes("how much")) {
      return "I can help you with pricing information! Could you tell me which product or service you're interested in?";
    }
    
    // Availability
    if (lowerMessage.includes("available") || lowerMessage.includes("stock") || lowerMessage.includes("in stock")) {
      return "Let me check availability for you! Which item are you looking for?";
    }
    
    // Shipping
    if (lowerMessage.includes("ship") || lowerMessage.includes("delivery") || lowerMessage.includes("shipping")) {
      return "We offer free standard shipping (5-7 business days) on orders over $50, and express shipping (2-3 business days) for $9.99. Which option interests you?";
    }
    
    // Default contextual response
    return "I understand. Let me help you with that. Could you provide a bit more detail so I can assist you better? Or feel free to use the quick action buttons below for common requests!";
  };

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const newMessage: Message = {
      id: messages.length + 1,
      text: inputValue,
      isBot: false,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, newMessage]);
    setInputValue("");
    setIsTyping(true);

    // Simulate bot response
    setTimeout(() => {
      const response = getBotResponse(inputValue, conversationContext);
      
      if (response === "talk_to_human") {
        setIsTyping(false);
        setShowEscalation(true);
        setIsConnecting(true);
        
        setTimeout(() => {
          setIsConnecting(false);
        }, 3000);
      } else {
        const botMessage: Message = {
          id: messages.length + 2,
          text: response,
          isBot: true,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, botMessage]);
        setIsTyping(false);
      }
    }, 1500);
  };

  const handleQuickAction = (action: string) => {
    const actionMessage: Message = {
      id: messages.length + 1,
      text: action,
      isBot: false,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, actionMessage]);
    setIsTyping(true);

    setTimeout(() => {
      const response = getBotResponse(action, conversationContext);
      
      if (response === "talk_to_human") {
        setIsTyping(false);
        setShowEscalation(true);
        setIsConnecting(true);
        
        setTimeout(() => {
          setIsConnecting(false);
        }, 3000);
      } else {
        const botMessage: Message = {
          id: messages.length + 2,
          text: response,
          isBot: true,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, botMessage]);
        setIsTyping(false);
      }
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e27] via-[#1a1345] to-[#2d1b69] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl h-[90vh] bg-gradient-to-br from-black/40 to-black/20 backdrop-blur-xl border border-[#4DA6FF]/20 rounded-3xl shadow-2xl shadow-[#4DA6FF]/10 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4DA6FF]/10 to-[#8A7CFF]/10 border-b border-[#4DA6FF]/20 p-6 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-[#4DA6FF] shadow-lg shadow-[#4DA6FF]/30">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1601219992101-9c6430278e68?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmdXR1cmlzdGljJTIwQUklMjB3b21hbiUyMGJsdWUlMjBoYWlyJTIwdGVjaHxlbnwxfHx8fDE3NzM5ODI2Nzh8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
                  alt="AIRA Avatar"
                  className="w-full h-full object-cover"
                />
              </div>
              <motion.div
                className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-black"
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
            </div>
            
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-white">AIRA – AI Support Assistant</h1>
                <Sparkles className="w-5 h-5 text-[#4DA6FF]" />
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-300">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span>Online • Ready to Help</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Language Selector */}
              <div className="relative">
                <button
                  onClick={() => {
                    const languages = ["English", "Hindi", "Spanish"];
                    const currentIndex = languages.indexOf(selectedLanguage);
                    const nextIndex = (currentIndex + 1) % languages.length;
                    setSelectedLanguage(languages[nextIndex]);
                  }}
                  className="flex items-center gap-2 px-3 py-2 bg-[#4DA6FF]/20 hover:bg-[#4DA6FF]/30 border border-[#4DA6FF]/30 rounded-full text-white text-sm transition-all"
                >
                  <Globe className="w-4 h-4" />
                  <span>{selectedLanguage}</span>
                </button>
              </div>

              {/* Chat History */}
              <button
                className="p-2 bg-[#4DA6FF]/20 hover:bg-[#4DA6FF]/30 border border-[#4DA6FF]/30 rounded-full text-white transition-all"
                onClick={() => setShowChatHistory(!showChatHistory)}
              >
                <Clock className="w-5 h-5" />
              </button>

              {/* Notifications */}
              <button className="relative p-2 bg-[#4DA6FF]/20 hover:bg-[#4DA6FF]/30 border border-[#4DA6FF]/30 rounded-full text-white transition-all">
                <MessageSquare className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border border-black" />
              </button>
            </div>
          </div>
        </div>

        {/* Chat Messages */}
        <div
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto px-6 py-6 space-y-4"
          style={{
            backgroundImage: `radial-gradient(circle at 20% 50%, rgba(77, 166, 255, 0.05) 0%, transparent 50%),
                             radial-gradient(circle at 80% 80%, rgba(138, 124, 255, 0.05) 0%, transparent 50%)`,
          }}
        >
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message.text}
              isBot={message.isBot}
              timestamp={message.timestamp}
            />
          ))}
          
          {isTyping && <TypingIndicator />}
          
          <AnimatePresence>
            {showEscalation && <EscalationCard isConnecting={isConnecting} />}
          </AnimatePresence>
          
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Actions */}
        <div className="px-6 py-3">
          <QuickActions onActionClick={handleQuickAction} />
        </div>

        {/* Input Area */}
        <div className="p-6 bg-gradient-to-r from-[#4DA6FF]/10 to-[#8A7CFF]/10 border-t border-[#4DA6FF]/20 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleSend()}
                placeholder="Ask AIRA anything about our services..."
                className="w-full px-5 py-3 bg-black/30 border border-[#4DA6FF]/30 rounded-full text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#4DA6FF]/50 backdrop-blur-sm"
              />
            </div>
            
            <button
              onClick={handleSend}
              className="p-3 bg-gradient-to-r from-[#4DA6FF] to-[#3b8ee6] hover:from-[#3b8ee6] hover:to-[#4DA6FF] rounded-full text-white shadow-lg shadow-[#4DA6FF]/30 transition-all hover:scale-105 active:scale-95"
            >
              <Send className="w-5 h-5" />
            </button>
            
            <button className="p-3 bg-gradient-to-r from-[#8A7CFF]/30 to-[#4DA6FF]/30 hover:from-[#8A7CFF]/40 hover:to-[#4DA6FF]/40 border border-[#8A7CFF]/30 rounded-full text-white transition-all hover:scale-105 active:scale-95">
              <Mic className="w-5 h-5" />
            </button>
          </div>
          
          <div className="mt-3 text-center text-xs text-gray-500">
            Powered by AIRA AI • Your intelligent support companion
          </div>
        </div>
      </div>

      {/* Chat History Panel */}
      <ChatHistory
        isOpen={showChatHistory}
        onClose={() => setShowChatHistory(false)}
        onSelectSession={(sessionId) => {
          console.log("Selected session:", sessionId);
          setShowChatHistory(false);
        }}
      />
    </div>
  );
}

export default App;