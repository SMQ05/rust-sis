"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { useParentAuth } from "@/stores/parent-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MessageSquare, Send, Loader2, AlertCircle, User, Clock } from "lucide-react";

interface MessageThread {
  id: string;
  teacher_name: string;
  subject: string;
  last_message: string;
  last_message_at: string;
  unread_count: number;
}

interface Message {
  id: string;
  sender_name: string;
  sender_role: string;
  content: string;
  created_at: string;
}

export default function ParentMessagesPage() {
  const { user } = useParentAuth();
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchThreads = async () => {
      try {
        const data = await api.get<MessageThread[]>(endpoints.parent.messages.threads);
        setThreads(Array.isArray(data) ? data : []);
      } catch {
        // Show empty state if API not available
        setThreads([]);
      } finally {
        setLoading(false);
      }
    };
    fetchThreads();
  }, []);

  const loadMessages = async (threadId: string) => {
    setSelectedThread(threadId);
    try {
      const data = await api.get<Message[]>(endpoints.parent.messages.thread(threadId));
      setMessages(Array.isArray(data) ? data : []);
    } catch {
      setMessages([]);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !selectedThread) return;
    setSending(true);
    setError("");
    try {
      await api.post(endpoints.parent.messages.reply(selectedThread), { content: newMessage });
      setNewMessage("");
      await loadMessages(selectedThread);
    } catch (err: any) {
      setError(err?.message || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
        <p className="text-slate-500">Communicate with your child&apos;s teachers</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Thread List */}
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Conversations</h2>
          {threads.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No messages yet</p>
                <p className="text-xs text-slate-400 mt-1">Messages from teachers will appear here</p>
              </CardContent>
            </Card>
          ) : (
            threads.map((thread) => (
              <button
                key={thread.id}
                onClick={() => loadMessages(thread.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selectedThread === thread.id
                    ? "border-teal-300 bg-teal-50"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{thread.teacher_name}</span>
                  {thread.unread_count > 0 && (
                    <Badge className="bg-teal-600 text-white text-xs">{thread.unread_count}</Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{thread.subject}</p>
                <p className="text-xs text-slate-400 truncate mt-1">{thread.last_message}</p>
              </button>
            ))
          )}
        </div>

        {/* Message Area */}
        <div className="md:col-span-2">
          {selectedThread ? (
            <Card className="h-[500px] flex flex-col">
              <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender_role === "parent" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[70%] rounded-lg px-4 py-2 ${
                        msg.sender_role === "parent"
                          ? "bg-teal-600 text-white"
                          : "bg-slate-100 text-slate-900"
                      }`}
                    >
                      <p className="text-xs font-medium mb-1 opacity-75">{msg.sender_name}</p>
                      <p className="text-sm">{msg.content}</p>
                      <p className="text-xs opacity-50 mt-1">
                        {new Date(msg.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
              <div className="p-4 border-t flex gap-2">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                />
                <Button onClick={handleSend} disabled={sending || !newMessage.trim()} className="bg-teal-600 hover:bg-teal-700">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="h-[500px] flex items-center justify-center">
              <CardContent className="text-center">
                <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">Select a conversation to view messages</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
