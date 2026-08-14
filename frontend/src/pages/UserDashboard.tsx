import React, { useState, useEffect, useRef } from "react";
import { Routes, Route } from "react-router-dom";
import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { MessageSquare, Send, Users, Activity, Smile, Phone, Trash2, Paperclip, X, Edit2, Upload, CheckCircle2, Clock, AlertCircle, ArrowRight, ArrowLeft, CheckSquare, Image, Video, File, Download, FileText } from "lucide-react";
import EmojiPicker, { EmojiStyle } from 'emoji-picker-react';

export function UserDashboard() {
  return (
    <DashboardLayout isAdmin={false}>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/connections" element={<Connections />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/campaigns" element={<Campaigns />} />
        <Route path="/contacts" element={<Contacts />} />
        <Route path="/api-keys" element={<ApiKeys />} />
        <Route path="/billing" element={<Billing />} />
        <Route path="/settings" element={<UserSettings />} />
      </Routes>
    </DashboardLayout>
  );
}

import { Badge } from "../components/ui/Badge";

function Overview() {
  const [data, setData] = useState({
    messagesSent: 0,
    activeContacts: 0,
    successRate: "0.0",
    recentMessages: [] as any[]
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/dashboard/stats', {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const result = await res.json();
      if (result.success && result.data) {
        setData(result.data);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard stats", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    // Auto refresh every 15 seconds
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, []);

  const stats = [
    { title: "Messages Sent", value: data.messagesSent.toLocaleString(), icon: Send },
    { title: "Active Contacts", value: data.activeContacts.toLocaleString(), icon: Users },
    { title: "Success Rate", value: `${data.successRate}%`, icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard Overview</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardContent className="p-6 flex items-center space-x-4">
              <div className="p-3 bg-brand/10 rounded-full">
                <stat.icon className="h-6 w-6 text-brand" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-400">{stat.title}</p>
                <p className="text-2xl font-bold text-white">
                  {loading ? "..." : stat.value}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Messages</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && data.recentMessages.length === 0 ? (
            <div className="text-gray-400 text-sm py-8 text-center">Loading...</div>
          ) : data.recentMessages.length === 0 ? (
            <div className="text-gray-400 text-sm py-8 text-center border border-dashed border-dark-border rounded-lg">
              No recent messages found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-border text-sm text-gray-400">
                    <th className="pb-3 font-medium">To</th>
                    <th className="pb-3 font-medium">Content</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border">
                  {data.recentMessages.map((msg: any) => (
                    <tr key={msg.id}>
                      <td className="py-3 text-sm text-white">{msg.recipientNumber}</td>
                      <td className="py-3 text-sm text-gray-300 truncate max-w-[200px]">{msg.content || (msg.mediaUrl ? '[Media]' : '')}</td>
                      <td className="py-3 text-sm">
                        <Badge variant={msg.status === 'DELIVERED' || msg.status === 'READ' || msg.status === 'SENT' ? 'success' : msg.status === 'FAILED' ? 'danger' : 'warning'}>
                          {msg.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-sm text-gray-400 text-right">
                        {new Date(msg.createdAt).toLocaleDateString()} {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Connections() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [deviceLimit, setDeviceLimit] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/sessions", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      if (data.success) {
        setSessions(data.sessions);
        setDeviceLimit(data.deviceLimit);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(() => {
      // Only fetch if any session is in a non-connected/non-disconnected state
      const needsPolling = sessions.some(s => s.status === 'INITIALIZING' || s.status === 'QR_READY');
      if (needsPolling) {
        fetchStatus();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [sessions]);

  const handleConnect = async () => {
    if (sessions.length >= deviceLimit) return;
    try {
      await fetch("/api/sessions/create", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      fetchStatus();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDisconnect = async (id: string) => {
    if (!window.confirm("Are you sure you want to disconnect this device?")) return;
    try {
      await fetch(`/api/sessions/${id}/disconnect`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      fetchStatus();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-400">Loading devices...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">WhatsApp Connections</h1>
          <p className="text-sm text-gray-400 mt-1">Devices: {sessions.length} / {deviceLimit}</p>
        </div>
        {sessions.length < deviceLimit && (
          <Button variant="primary" onClick={handleConnect}>Add New Device</Button>
        )}
      </div>

      {sessions.length === 0 ? (
        <Card>
          <CardContent className="p-8 flex flex-col items-center justify-center text-center min-h-[300px]">
            <div className="bg-dark-surface p-4 rounded-xl border border-dark-border mb-4">
              <MessageSquare className="h-12 w-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-white mb-2">No devices connected</h3>
            <p className="text-gray-400 max-w-sm mb-6">
              Link your WhatsApp account by scanning the QR code to start sending notifications automatically.
            </p>
            {deviceLimit > 0 ? (
              <Button variant="primary" onClick={handleConnect}>Add Device</Button>
            ) : (
              <p className="text-red-400 text-sm">Please upgrade your package to add devices.</p>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sessions.map(session => (
            <Card key={session.id}>
              <CardHeader className="border-b border-dark-border flex flex-row justify-between items-center pb-4">
                <CardTitle className="text-lg">{session.sessionName || 'WhatsApp Device'}</CardTitle>
                <Button variant="danger" size="sm" onClick={() => handleDisconnect(session.id)}>Disconnect</Button>
              </CardHeader>
              <CardContent className="p-6 flex flex-col items-center justify-center text-center min-h-[250px]">
                
                {(session.status === "INITIALIZING") && <p className="text-gray-400">Loading session status...</p>}
                
                {session.status === "DISCONNECTED" && (
                  <p className="text-red-400">This device is disconnected.</p>
                )}

                {session.status === "QR_READY" && session.qrCode && (
                  <>
                    <h3 className="text-sm font-medium text-white mb-4">Scan this QR Code in WhatsApp</h3>
                    <div className="bg-white p-2 rounded-xl mb-4 inline-block">
                      <img src={session.qrCode} alt="WhatsApp QR Code" className="w-48 h-48" />
                    </div>
                    <p className="text-gray-400 text-xs">Open WhatsApp &gt; Linked Devices &gt; Link a Device</p>
                  </>
                )}

                {session.status === "CONNECTED" && (
                  <>
                    <div className="bg-brand/20 p-4 rounded-full border border-brand/50 mb-4">
                      <MessageSquare className="h-8 w-8 text-brand" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">Device Connected!</h3>
                    <p className="text-gray-300 text-sm">
                      Phone Number: <span className="font-mono text-brand">{session.phoneNumber || 'Unknown'}</span>
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Messages() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [activeChat, setActiveChat] = useState<string | null>(null);
  
  const [newMessage, setNewMessage] = useState("");
  const [newRecipient, setNewRecipient] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<{url: string, type: string} | null>(null);

  const [featureMediaAttachment, setFeatureMediaAttachment] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [contacts, setContacts] = useState<any[]>([]);

  const [searchChatQuery, setSearchChatQuery] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchContacts = async () => {
    try {
      const res = await fetch("/api/contacts", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      if (data.success) {
        setContacts(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const res = await fetch("/api/sessions", {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        const data = await res.json();
        if (data.success) {
          const connectedSessions = data.sessions.filter((s: any) => s.status === 'CONNECTED');
          setSessions(connectedSessions);
          setFeatureMediaAttachment(data.featureMediaAttachment || false);
          if (connectedSessions.length > 0) {
            setSelectedSessionId(connectedSessions[0].id);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchSessions();
    fetchContacts();
  }, []);

  const fetchMessages = async () => {
    if (!selectedSessionId) return;
    try {
      const res = await fetch(`/api/messages?sessionId=${selectedSessionId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      if (data.success) {
        setMessages(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const resolveContactName = (jidOrNumber: string) => {
    let cleanNum = jidOrNumber.replace('@s.whatsapp.net', '');
    const contact = contacts.find(c => c.phoneNumber === cleanNum);
    return contact ? contact.name : null;
  };

  const handleAddContact = async (jidOrNumber: string) => {
    let cleanNum = jidOrNumber.replace('@s.whatsapp.net', '');
    const name = prompt(`Enter name for ${cleanNum}:`);
    if (!name) return;
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ name, phoneNumber: cleanNum })
      });
      if (res.ok) fetchContacts();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [selectedSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeChat]);

  // Group messages by recipient
  const chats = messages.reduce((acc, msg) => {
    if (!acc[msg.recipientNumber]) {
      acc[msg.recipientNumber] = [];
    }
    acc[msg.recipientNumber].push(msg);
    return acc;
  }, {} as Record<string, any[]>);

  const handleMarkAsRead = async (num: string) => {
    if (!selectedSessionId) return;
    try {
      // Optimistic update
      setMessages(prev => prev.map(m => 
        (m.recipientNumber === num && m.direction === 'INBOUND') ? { ...m, status: 'READ' } : m
      ));
      
      await fetch(`/api/messages/read/${num}?sessionId=${selectedSessionId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChat = async (e: React.MouseEvent, num: string) => {
    e.stopPropagation(); // prevent setting activeChat
    if (!confirm(`Are you sure you want to delete the chat with ${num}?`)) return;
    try {
      const res = await fetch(`/api/messages/chat/${num}?sessionId=${selectedSessionId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      if (res.ok) {
        if (activeChat === num) {
          setActiveChat(null);
        }
        fetchMessages();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSend = async (recipientNumber: string) => {
    if (!recipientNumber || (!newMessage.trim() && !selectedFile) || !selectedSessionId) return;
    
    setSending(true);
    try {
      let res;
      if (selectedFile) {
        const formData = new FormData();
        formData.append("media", selectedFile);
        formData.append("recipient", recipientNumber);
        formData.append("sessionId", selectedSessionId);
        if (newMessage.trim()) formData.append("caption", newMessage.trim());

        res = await fetch("/api/messages/send-media", {
          method: "POST",
          headers: { 
            Authorization: `Bearer ${localStorage.getItem("token")}` 
          },
          body: formData
        });
      } else {
        res = await fetch("/api/messages/send", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}` 
          },
          body: JSON.stringify({ recipient: recipientNumber, message: newMessage, sessionId: selectedSessionId })
        });
      }

      const data = await res.json();
      if (data.success) {
        setNewMessage("");
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setShowEmojiPicker(false);
        if (showNewChat) {
          setShowNewChat(false);
          setActiveChat(recipientNumber);
          setNewRecipient("");
        }
        fetchMessages();
      } else {
        alert(data.message || 'Failed to send message');
      }
    } catch (err) {
      alert('Network error occurred');
    } finally {
      setSending(false);
    }
  };

  const activeChatMessages = activeChat ? (chats[activeChat] || []) : [];

  // When a chat is opened, also mark it as read immediately if not already
  useEffect(() => {
    if (activeChat) {
      const hasUnread = (chats[activeChat] || []).some(m => m.direction === 'INBOUND' && m.status !== 'READ');
      if (hasUnread) {
        handleMarkAsRead(activeChat);
      }
    }
  }, [activeChat, chats]);

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col space-y-4">
      <div className="flex justify-between items-center shrink-0">
        <h1 className="text-2xl font-bold text-white tracking-tight">Messages</h1>
        <div className="w-64">
          <select 
            className="w-full bg-dark-surface border border-dark-border rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-brand text-sm"
            value={selectedSessionId}
            onChange={(e) => {
              setSelectedSessionId(e.target.value);
              setActiveChat(null);
              setShowNewChat(false);
            }}
          >
            {sessions.length === 0 ? (
              <option value="">No connected devices</option>
            ) : (
              sessions.map(s => (
                <option key={s.id} value={s.id}>{s.sessionName} ({s.phoneNumber})</option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden border border-dark-border rounded-xl bg-dark-bg">
        {/* Left Sidebar (Chats List) */}
        <div className="w-1/3 border-r border-dark-border flex flex-col bg-dark-surface/50">
          <div className="p-4 border-b border-dark-border space-y-3">
            <Button className="w-full" onClick={() => { setShowNewChat(true); setActiveChat(null); }}>
              New Chat
            </Button>
            <Input 
              placeholder="Search conversations..." 
              value={searchChatQuery}
              onChange={(e) => setSearchChatQuery(e.target.value)}
              className="w-full bg-dark-bg text-sm h-9"
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {Object.keys(chats).length === 0 && !showNewChat ? (
              <p className="text-gray-500 text-center p-4 text-sm">No messages yet.</p>
            ) : (
              Object.keys(chats).filter(num => {
                const name = resolveContactName(num) || num;
                return name.toLowerCase().includes(searchChatQuery.toLowerCase());
              }).sort((a,b) => {
                const lastA = chats[a][chats[a].length - 1].createdAt;
                const lastB = chats[b][chats[b].length - 1].createdAt;
                return new Date(lastB).getTime() - new Date(lastA).getTime();
              }).map(num => {
                const lastMsg = chats[num][chats[num].length - 1];
                const unreadCount = chats[num].filter(m => m.direction === 'INBOUND' && m.status !== 'READ').length;
                return (
                  <div 
                    key={num} 
                    onClick={() => { 
                      setActiveChat(num); 
                      setShowNewChat(false); 
                    }}
                    className={`p-4 border-b border-dark-border cursor-pointer hover:bg-dark-surface transition-colors flex justify-between items-center group ${activeChat === num ? 'bg-dark-surface border-l-4 border-l-brand' : ''}`}
                  >
                    <div className="flex-1 overflow-hidden">
                      <div className="font-medium text-white mb-1 flex items-center">
                         <Phone className="w-3 h-3 mr-2 text-gray-400" />
                         {resolveContactName(num) || num.split('@')[0]}
                         {unreadCount > 0 && (
                           <span className="ml-2 text-[10px] font-bold bg-red-500 text-white px-2 py-0.5 rounded-full shadow-sm">
                             {unreadCount}
                           </span>
                         )}
                      </div>
                      <div className="text-xs text-gray-400 truncate">
                        {lastMsg.direction === 'OUTBOUND' && <span className="mr-1">You:</span>}
                        {lastMsg.content}
                      </div>
                    </div>
                    <button 
                      onClick={(e) => handleDeleteChat(e, num)}
                      className="text-gray-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-2"
                      title="Delete chat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Right Pane (Chat Window) */}
        <div className="w-2/3 flex flex-col relative bg-dark-bg">
          {showNewChat ? (
            <div className="flex-1 flex flex-col p-6 items-center justify-center">
               <div className="bg-dark-surface p-6 rounded-xl border border-dark-border w-full max-w-md text-center">
                  <MessageSquare className="w-12 h-12 text-brand mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-white mb-2">Start a New Chat</h3>
                  <p className="text-sm text-gray-400 mb-6">Enter a WhatsApp number or select from Contacts.</p>
                  
                  <div className="mb-6 text-left relative">
                    <label className="block text-xs font-medium text-gray-400 mb-1">Search Contact or Enter Number</label>
                    <Input 
                      placeholder="Name or 628123456789..." 
                      value={newRecipient} 
                      onChange={(e) => setNewRecipient(e.target.value)} 
                    />
                    
                    {newRecipient.trim() && !contacts.some(c => c.phoneNumber === newRecipient) && contacts.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-dark-bg border border-dark-border rounded-md shadow-lg max-h-48 overflow-y-auto">
                        {contacts.filter(c => c.name.toLowerCase().includes(newRecipient.toLowerCase()) || c.phoneNumber.includes(newRecipient)).length > 0 ? (
                          contacts.filter(c => c.name.toLowerCase().includes(newRecipient.toLowerCase()) || c.phoneNumber.includes(newRecipient)).map(c => (
                            <div 
                              key={c.id}
                              className="px-3 py-2 hover:bg-dark-surface cursor-pointer text-sm border-b border-dark-border/50 last:border-0"
                              onClick={() => {
                                setNewRecipient(c.phoneNumber);
                              }}
                            >
                              <div className="text-white font-medium">{c.name}</div>
                              <div className="text-gray-400 text-xs">{c.phoneNumber}</div>
                            </div>
                          ))
                        ) : (
                          <div className="px-3 py-3 text-xs text-gray-500 text-center">No contacts found. Press Start Chatting to message this number directly.</div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <Button 
                    className="w-full" 
                    disabled={!newRecipient.trim()} 
                    onClick={() => { 
                      const cleanNum = newRecipient.replace(/\D/g, '');
                      const formatted = cleanNum.startsWith('0') ? '62' + cleanNum.substring(1) : cleanNum;
                      const finalJid = formatted.includes('@') ? formatted : `${formatted}@s.whatsapp.net`;
                      setActiveChat(finalJid); 
                      setShowNewChat(false); 
                    }}
                  >
                    Start Chatting
                  </Button>
               </div>
            </div>
          ) : activeChat ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-dark-border bg-dark-surface/80 flex items-center">
                <div className="w-10 h-10 rounded-full bg-brand/20 flex items-center justify-center mr-3">
                  <Users className="w-5 h-5 text-brand" />
                </div>
                <div>
                  <h3 className="font-medium text-white">{resolveContactName(activeChat) || activeChat.split('@')[0]}</h3>
                  <div className="flex items-center space-x-2 mt-0.5">
                     <p className="text-xs text-gray-400">WhatsApp Contact</p>
                     {!resolveContactName(activeChat) && (
                       <button 
                         onClick={() => handleAddContact(activeChat)} 
                         className="text-[10px] bg-dark-bg border border-dark-border px-2 py-0.5 rounded text-gray-300 hover:text-white transition-colors"
                       >
                         + Add to Contacts
                       </button>
                     )}
                  </div>
                </div>
              </div>
              
              {/* Chat History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {activeChatMessages.map((msg: any) => {
                  const isOutbound = msg.direction === 'OUTBOUND';
                  return (
                    <div key={msg.id} className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                        isOutbound 
                          ? 'bg-brand text-white rounded-tr-sm' 
                          : 'bg-dark-surface border border-dark-border text-gray-200 rounded-tl-sm'
                      }`}>
                        <div className="flex flex-col">
                          {msg.messageType && msg.messageType !== 'text' && (
                            <div className="mb-2">
                              {msg.mediaUrl ? (
                                msg.messageType === 'image' ? (
                                  <img 
                                    src={msg.mediaUrl} 
                                    alt="media" 
                                    className="max-w-full rounded-lg max-h-64 object-contain bg-black/10 cursor-pointer hover:opacity-90 transition-opacity" 
                                    onClick={() => setLightboxMedia({url: msg.mediaUrl, type: msg.messageType})}
                                  />
                                ) : msg.messageType === 'video' ? (
                                  <div className="relative group cursor-pointer" onClick={() => setLightboxMedia({url: msg.mediaUrl, type: msg.messageType})}>
                                    <video src={msg.mediaUrl} className="max-w-full rounded-lg max-h-64 bg-black/10" />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                                      <Video className="w-12 h-12 text-white" />
                                    </div>
                                  </div>
                                ) : (
                                  <a href={msg.mediaUrl} target="_blank" rel="noreferrer" className="flex items-center space-x-2 bg-black/20 p-3 rounded-lg hover:bg-black/30 transition-colors">
                                    <File className="w-6 h-6" />
                                    <span className="text-sm font-medium underline">Download Document</span>
                                  </a>
                                )
                              ) : (
                                <div className="flex items-center space-x-2 bg-black/20 p-2 rounded w-fit">
                                  {msg.messageType === 'image' && <Image className="w-4 h-4" />}
                                  {msg.messageType === 'video' && <Video className="w-4 h-4" />}
                                  {msg.messageType === 'document' && <File className="w-4 h-4" />}
                                  <span className="text-xs opacity-80 uppercase tracking-wider font-semibold">{msg.messageType}</span>
                                </div>
                              )}
                            </div>
                          )}
                          {msg.content && <p className="text-sm whitespace-pre-wrap">{msg.content}</p>}
                        </div>
                        <div className={`text-[10px] mt-1 text-right ${isOutbound ? 'text-brand-300/80' : 'text-gray-500'}`}>
                          {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          {isOutbound && (
                            <span className="ml-2 inline-block">
                              {msg.status === 'QUEUED' ? '🕒' : msg.status === 'SENT' ? '✓' : msg.status === 'DELIVERED' ? '✓✓' : '✓✓'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
              
              {/* Message Input */}
              <div className="p-4 bg-dark-surface border-t border-dark-border">
                {showEmojiPicker && (
                  <div className="absolute bottom-20 left-4 z-50">
                    <EmojiPicker 
                      theme="dark" 
                      emojiStyle={EmojiStyle.NATIVE}
                      onEmojiClick={(emojiData) => setNewMessage(prev => prev + emojiData.emoji)} 
                    />
                  </div>
                )}
                
                {selectedFile && (
                  <div className="mb-2 px-3 py-2 bg-dark-bg border border-dark-border rounded-lg inline-flex items-center">
                    <Paperclip className="w-4 h-4 mr-2 text-brand" />
                    <span className="text-sm text-gray-300 mr-4 truncate max-w-xs">{selectedFile.name}</span>
                    <button onClick={() => { setSelectedFile(null); if(fileInputRef.current) fileInputRef.current.value = ''; }} className="text-gray-500 hover:text-white">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
                
                <div className="flex items-end space-x-2">
                  <button 
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="p-3 text-gray-400 hover:text-white transition-colors bg-dark-bg border border-dark-border rounded-lg h-[46px] flex items-center justify-center"
                  >
                    <Smile className="w-5 h-5" />
                  </button>
                  
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) setSelectedFile(e.target.files[0]);
                    }} 
                  />
                  
                  <button 
                    onClick={() => {
                      if (!featureMediaAttachment) {
                        alert("Your current package does not support sending media.");
                        return;
                      }
                      fileInputRef.current?.click();
                    }}
                    className={`p-3 transition-colors bg-dark-bg border border-dark-border rounded-lg h-[46px] flex items-center justify-center ${featureMediaAttachment ? 'text-gray-400 hover:text-white' : 'text-gray-600 cursor-not-allowed'}`}
                    title={featureMediaAttachment ? "Attach File" : "Media attachments not available in your package"}
                  >
                    <Paperclip className="w-5 h-5" />
                  </button>
                  
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 bg-dark-bg border border-dark-border rounded-lg p-3 text-white focus:outline-none focus:ring-1 focus:ring-brand resize-none min-h-[46px] max-h-32"
                    rows={1}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend(activeChat);
                      }
                    }}
                  />
                  <Button 
                    className="h-[46px] px-6" 
                    disabled={sending || !newMessage.trim()}
                    onClick={() => handleSend(activeChat)}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Send
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500 flex-col">
              <MessageSquare className="w-16 h-16 text-dark-border mb-4" />
              <p>Select a chat or start a new one.</p>
            </div>
          )}
        </div>
      </div>
      
      {/* Lightbox Overlay */}
      {lightboxMedia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="absolute top-4 right-4 flex space-x-4">
            <a href={lightboxMedia.url} download className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
              <Download className="w-6 h-6" />
            </a>
            <button onClick={() => setLightboxMedia(null)} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="max-w-4xl max-h-[80vh] w-full flex items-center justify-center">
            {lightboxMedia.type === 'image' ? (
              <img src={lightboxMedia.url} alt="Fullscreen" className="max-w-full max-h-[80vh] object-contain rounded-lg" />
            ) : (
              <video src={lightboxMedia.url} controls autoPlay className="max-w-full max-h-[80vh] rounded-lg" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Campaigns() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  
  const [showModal, setShowModal] = useState(false);
  const [step, setStep] = useState(1);
  const [creating, setCreating] = useState(false);
  
  // Form State
  const [name, setName] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [messageTemplate, setMessageTemplate] = useState("");
  const [delayMin, setDelayMin] = useState(5);
  const [delayMax, setDelayMax] = useState(10);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [featureMedia, setFeatureMedia] = useState(false);
  const [msgLimit, setMsgLimit] = useState(0);
  const [msgSent, setMsgSent] = useState(0);

  const [selectedCampaignForReport, setSelectedCampaignForReport] = useState<any>(null);
  const [campaignTargets, setCampaignTargets] = useState<any[]>([]);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const openReport = async (camp: any) => {
    setSelectedCampaignForReport(camp);
    setShowReportModal(true);
    setLoadingTargets(true);
    setCampaignTargets([]);
    try {
      const res = await fetch(`/api/campaigns/${camp.id}/targets`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      if (data.success) {
        setCampaignTargets(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTargets(false);
    }
  };

  const downloadReportCsv = () => {
    if (!campaignTargets.length) return;
    const header = "Name,Phone Number,Status,Notes\n";
    const csvContent = campaignTargets.map(t => {
      const name = t.name.replace(/"/g, '""');
      const phone = t.phoneNumber;
      const status = t.status;
      const error = t.errorMessage ? t.errorMessage.replace(/"/g, '""') : "";
      return `"${name}","${phone}","${status}","${error}"`;
    }).join("\n");
    
    const blob = new Blob([header + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Campaign_Report_${selectedCampaignForReport?.name || 'export'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const fetchData = async () => {
    try {
      const [campRes, sessRes, contRes] = await Promise.all([
        fetch("/api/campaigns", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }),
        fetch("/api/sessions", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }),
        fetch("/api/contacts", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      ]);
      
      const campData = await campRes.json();
      const sessData = await sessRes.json();
      const contData = await contRes.json();
      
      if (campData.success) setCampaigns(campData.data);
      if (sessData.success) {
        setSessions(sessData.sessions.filter((s:any) => s.status === 'CONNECTED'));
        setFeatureMedia(sessData.featureMediaAttachment || false);
        setMsgLimit(sessData.messageLimit || 0);
        setMsgSent(sessData.messagesSentThisCycle || 0);
      }
      if (contData.success) setContacts(contData.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // Auto refresh progress
    return () => clearInterval(interval);
  }, []);

  const handleCreate = async () => {
    if (!name || !sessionId || !messageTemplate || selectedContactIds.length === 0) {
      alert("Please fill all required fields.");
      return;
    }
    
    setCreating(true);
    
    // Map selected IDs to targets
    const targets = contacts.filter(c => selectedContactIds.includes(c.id)).map(c => ({
      name: c.name,
      phoneNumber: c.phoneNumber
    }));

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("sessionId", sessionId);
      formData.append("messageTemplate", messageTemplate);
      formData.append("delayMin", delayMin.toString());
      formData.append("delayMax", delayMax.toString());
      formData.append("targets", JSON.stringify(targets));
      if (mediaFile) formData.append("mediaFile", mediaFile);
      
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData
      });
      const data = await res.json();
      
      if (data.success) {
        setShowModal(false);
        setStep(1);
        setName("");
        setSessionId("");
        setMessageTemplate("");
        setSelectedContactIds([]);
        setMediaFile(null);
        fetchData();
      } else {
        alert(data.message || "Failed to create campaign");
      }
    } catch (err) {
      alert("Network error");
    } finally {
      setCreating(false);
    }
  };

  const toggleSelectContact = (id: string) => {
    setSelectedContactIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };
  
  const toggleSelectAll = () => {
    if (selectedContactIds.length === contacts.length) {
      setSelectedContactIds([]);
    } else {
      setSelectedContactIds(contacts.map(c => c.id));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white tracking-tight">Campaigns</h1>
        <Button onClick={() => setShowModal(true)}>Create Campaign</Button>
      </div>
      
      <div className="grid gap-6">
        {campaigns.length === 0 ? (
          <Card>
            <CardContent className="p-6">
              <p className="text-gray-400 text-center py-8">No campaigns created yet. Start broadcasting!</p>
            </CardContent>
          </Card>
        ) : (
          campaigns.map(camp => {
            const total = camp.targets.length;
            const sent = camp.targets.filter((t:any) => t.status === 'SENT').length;
            const failed = camp.targets.filter((t:any) => t.status === 'FAILED').length;
            const pending = camp.targets.filter((t:any) => t.status === 'PENDING').length;
            const progress = total > 0 ? ((sent + failed) / total) * 100 : 0;
            
            return (
              <Card key={camp.id} className="border-dark-border bg-dark-bg">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-white">{camp.name}</h3>
                      <p className="text-sm text-gray-400 mt-1 flex items-center">
                        <Phone className="w-3 h-3 mr-1" />
                        Via: {camp.session.sessionName} ({camp.session.phoneNumber})
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="outline" size="sm" onClick={() => openReport(camp)} className="h-7 text-xs border-dark-border text-gray-300">
                        <FileText className="w-3 h-3 mr-1" /> Report
                      </Button>
                      {camp.status === 'PROCESSING' && <span className="bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full text-xs font-medium border border-blue-500/50 flex items-center"><Clock className="w-3 h-3 mr-1" /> Processing</span>}
                      {camp.status === 'COMPLETED' && <span className="bg-brand/20 text-brand px-3 py-1 rounded-full text-xs font-medium border border-brand/50 flex items-center"><CheckCircle2 className="w-3 h-3 mr-1" /> Completed</span>}
                    </div>
                  </div>
                  
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-gray-400">Progress</span>
                    <span className="text-white font-medium">{Math.round(progress)}%</span>
                  </div>
                  <div className="w-full bg-dark-surface rounded-full h-2.5 mb-6 border border-dark-border">
                    <div className="bg-brand h-2.5 rounded-full" style={{ width: `${progress}%` }}></div>
                  </div>
                  
                  <div className="grid grid-cols-4 gap-4 text-center">
                    <div className="bg-dark-surface p-3 rounded-lg border border-dark-border">
                      <div className="text-2xl font-bold text-white">{total}</div>
                      <div className="text-xs text-gray-400">Total</div>
                    </div>
                    <div className="bg-dark-surface p-3 rounded-lg border border-dark-border">
                      <div className="text-2xl font-bold text-brand">{sent}</div>
                      <div className="text-xs text-gray-400">Sent</div>
                    </div>
                    <div className="bg-dark-surface p-3 rounded-lg border border-dark-border">
                      <div className="text-2xl font-bold text-blue-400">{pending}</div>
                      <div className="text-xs text-gray-400">Pending</div>
                    </div>
                    <div className="bg-dark-surface p-3 rounded-lg border border-dark-border">
                      <div className="text-2xl font-bold text-red-400">{failed}</div>
                      <div className="text-xs text-gray-400">Failed</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-bg border border-dark-border rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-dark-border flex justify-between items-center bg-dark-surface">
              <h3 className="text-xl font-bold text-white">Create Campaign</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              {/* Stepper Header */}
              <div className="flex justify-between items-center mb-8 relative">
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-0.5 bg-dark-border z-0"></div>
                {[1, 2, 3, 4].map((s) => (
                  <div key={s} className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition-colors ${step >= s ? 'bg-brand text-white border-2 border-brand' : 'bg-dark-surface text-gray-500 border-2 border-dark-border'}`}>
                    {s}
                  </div>
                ))}
              </div>

              {step === 1 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                  <h4 className="text-lg font-medium text-white mb-2">Basic Information</h4>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Campaign Name</label>
                    <Input placeholder="e.g. Promo Merdeka" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Select Sender Device</label>
                    <select 
                      className="w-full bg-dark-bg border border-dark-border rounded-md px-3 py-3 text-white focus:outline-none focus:ring-2 focus:ring-brand"
                      value={sessionId}
                      onChange={(e) => setSessionId(e.target.value)}
                    >
                      <option value="">-- Choose a Connected Device --</option>
                      {sessions.map(s => (
                        <option key={s.id} value={s.id}>{s.sessionName} ({s.phoneNumber})</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                  <h4 className="text-lg font-medium text-white mb-2">Target Audience</h4>
                  <div className="flex justify-between items-center mb-4">
                    <p className="text-sm text-gray-400">Select contacts from your address book to receive this broadcast.</p>
                    <div className="bg-dark-bg border border-dark-border px-3 py-1.5 rounded-full text-xs font-medium">
                      Plan Limit: <span className="text-brand">{msgLimit - msgSent} left</span>
                    </div>
                  </div>
                  
                  <div className="border border-dark-border rounded-lg overflow-hidden flex flex-col max-h-64">
                    <div className="bg-dark-surface p-3 border-b border-dark-border flex justify-between items-center sticky top-0">
                      <label className="flex items-center space-x-2 text-sm text-white cursor-pointer">
                        <input type="checkbox" className="rounded border-gray-600 bg-dark-bg focus:ring-brand" checked={selectedContactIds.length === contacts.length && contacts.length > 0} onChange={toggleSelectAll} />
                        <span>Select All ({contacts.length})</span>
                      </label>
                      <span className="text-xs text-brand font-medium">{selectedContactIds.length} Selected</span>
                    </div>
                    <div className="overflow-y-auto p-2 bg-dark-bg">
                      {contacts.length === 0 ? (
                         <p className="text-xs text-gray-500 text-center p-4">No contacts available. Please add them in the Contacts menu first.</p>
                      ) : (
                         contacts.map(c => (
                           <label key={c.id} className="flex items-center space-x-3 p-2 hover:bg-dark-surface rounded cursor-pointer transition-colors">
                             <input type="checkbox" className="rounded border-gray-600 bg-dark-bg focus:ring-brand" checked={selectedContactIds.includes(c.id)} onChange={() => toggleSelectContact(c.id)} />
                             <div className="flex-1">
                               <div className="text-sm text-white font-medium">{c.name}</div>
                               <div className="text-xs text-gray-400">{c.phoneNumber}</div>
                             </div>
                           </label>
                         ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                  <h4 className="text-lg font-medium text-white mb-2">Message Template</h4>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2 flex justify-between">
                      <span>Message Content</span>
                      <span className="text-xs text-gray-500">Use [Name] to insert contact name</span>
                    </label>
                    <div className="relative border border-dark-border rounded-lg bg-dark-bg focus-within:ring-2 focus-within:ring-brand focus-within:border-transparent transition-all">
                      <textarea 
                        className="w-full bg-transparent p-4 text-white focus:outline-none min-h-[150px] resize-y"
                        placeholder="Hello [Name], we have a special promo for you!..."
                        value={messageTemplate}
                        onChange={(e) => setMessageTemplate(e.target.value)}
                      ></textarea>
                      <div className="flex justify-between items-center px-4 py-2 border-t border-dark-border bg-dark-surface/50 rounded-b-lg">
                        <div className="flex space-x-2 relative">
                          <button 
                            className="p-2 text-gray-400 hover:text-white transition-colors"
                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                          >
                            <Smile className="w-5 h-5" />
                          </button>
                          {showEmojiPicker && (
                            <div className="absolute bottom-full left-0 mb-2 z-50 shadow-2xl">
                              <EmojiPicker 
                                theme="dark" 
                                onEmojiClick={(e) => setMessageTemplate(prev => prev + e.emoji)}
                                width={300}
                                height={400}
                              />
                            </div>
                          )}
                          
                          <label className={`p-2 transition-colors cursor-pointer flex items-center space-x-1 ${featureMedia ? 'text-gray-400 hover:text-brand' : 'text-gray-600 cursor-not-allowed'}`}>
                            <Paperclip className="w-5 h-5" />
                            <span className="text-xs">Attach Media</span>
                            <input 
                              type="file" 
                              className="hidden" 
                              disabled={!featureMedia}
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  setMediaFile(e.target.files[0]);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                    {mediaFile && (
                      <div className="mt-3 bg-dark-surface border border-dark-border rounded-lg p-3 flex justify-between items-center">
                        <div className="flex items-center space-x-3 overflow-hidden">
                          <div className="bg-brand/20 p-2 rounded text-brand">
                            <Upload className="w-4 h-4" />
                          </div>
                          <div className="truncate text-sm text-white">{mediaFile.name}</div>
                        </div>
                        <button onClick={() => setMediaFile(null)} className="text-gray-500 hover:text-red-500">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    {!featureMedia && (
                      <p className="text-xs text-yellow-500 mt-2">Media attachments are not included in your current plan.</p>
                    )}
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                  <h4 className="text-lg font-medium text-white mb-2">Delay & Delivery Settings</h4>
                  <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-lg mb-6 flex items-start space-x-3">
                    <AlertCircle className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-blue-200 leading-relaxed">
                      To prevent WhatsApp from banning your number, messages will be sent with a random delay. 
                      A minimum of 5 seconds is highly recommended.
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">Minimum Delay (seconds)</label>
                      <Input type="number" min="1" value={delayMin} onChange={(e) => setDelayMin(parseInt(e.target.value))} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">Maximum Delay (seconds)</label>
                      <Input type="number" min="5" value={delayMax} onChange={(e) => setDelayMax(parseInt(e.target.value))} />
                    </div>
                  </div>

                  <div className="bg-dark-surface p-4 rounded-lg border border-dark-border mt-8">
                    <h5 className="font-medium text-white mb-2">Campaign Summary</h5>
                    <ul className="text-sm text-gray-400 space-y-1">
                      <li>Name: <span className="text-white">{name || '-'}</span></li>
                      <li>Recipients: <span className="text-brand font-bold">{selectedContactIds.length} contacts</span></li>
                      <li>Estimated Time: <span className="text-white">~{Math.round(((delayMin + delayMax) / 2) * selectedContactIds.length / 60)} minutes</span></li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-dark-border bg-dark-surface flex justify-between items-center">
              <Button variant="outline" onClick={() => step > 1 ? setStep(step - 1) : setShowModal(false)}>
                {step > 1 ? <><ArrowLeft className="w-4 h-4 mr-2" /> Back</> : 'Cancel'}
              </Button>
              
              {step < 4 ? (
                <Button 
                  onClick={() => setStep(step + 1)}
                  disabled={step === 1 && !sessionId}
                >
                  Next <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button onClick={handleCreate} disabled={creating}>
                  {creating ? 'Starting...' : <><CheckSquare className="w-4 h-4 mr-2" /> Start Campaign</>}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {showReportModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-bg border border-dark-border rounded-xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-dark-border flex justify-between items-center bg-dark-surface">
              <div>
                <h3 className="text-xl font-bold text-white">Campaign Report</h3>
                <p className="text-sm text-gray-400 mt-1">{selectedCampaignForReport?.name}</p>
              </div>
              <div className="flex items-center space-x-3">
                <Button variant="outline" size="sm" onClick={downloadReportCsv} disabled={loadingTargets || campaignTargets.length === 0}>
                  <Download className="w-4 h-4 mr-2" /> Download CSV
                </Button>
                <button onClick={() => setShowReportModal(false)} className="text-gray-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-0 overflow-y-auto flex-1 bg-dark-bg">
              <table className="min-w-full divide-y divide-dark-border">
                <thead className="bg-dark-surface sticky top-0">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Phone Number</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border">
                  {loadingTargets ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-gray-400">Loading report data...</td>
                    </tr>
                  ) : campaignTargets.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-gray-400">No targets found.</td>
                    </tr>
                  ) : (
                    campaignTargets.map((t, idx) => (
                      <tr key={idx} className="hover:bg-dark-surface/50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-white font-medium">{t.name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{t.phoneNumber}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                          {t.status === 'SENT' && <Badge variant="success" className="text-xs">Sent</Badge>}
                          {t.status === 'PENDING' && <Badge variant="default" className="text-xs bg-blue-500/20 text-blue-400">Pending</Badge>}
                          {t.status === 'FAILED' && <Badge variant="destructive" className="text-xs">Failed</Badge>}
                        </td>
                        <td className="px-6 py-4 text-sm text-red-400 max-w-xs truncate" title={t.errorMessage || ""}>
                          {t.errorMessage || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Contacts() {
  const [contacts, setContacts] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingContact, setEditingContact] = useState<any | null>(null);
  
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const fetchContacts = async () => {
    try {
      const res = await fetch("/api/contacts", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      if (data.success) {
        setContacts(data.data);
        setSelectedContacts([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const handleSaveContact = async () => {
    if (!name.trim() || !phoneNumber.trim()) {
      alert("Name and Phone Number are required.");
      return;
    }

    try {
      const url = editingContact ? `/api/contacts/${editingContact.id}` : "/api/contacts";
      const method = editingContact ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ name, phoneNumber })
      });
      const data = await res.json();
      if (data.success) {
        setShowModal(false);
        setEditingContact(null);
        setName("");
        setPhoneNumber("");
        fetchContacts();
      } else {
        alert(data.message || "Failed to save contact");
      }
    } catch (err) {
      alert("Network error");
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this contact?")) return;
    try {
      const res = await fetch(`/api/contacts/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      if (res.ok) {
        fetchContacts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleBulkDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete ${selectedContacts.length} contacts?`)) return;
    try {
      const res = await fetch(`/api/contacts/bulk-delete`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ ids: selectedContacts })
      });
      if (res.ok) {
        fetchContacts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadCsv = async () => {
    if (!uploadFile) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", uploadFile);

    try {
      const res = await fetch("/api/contacts/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setShowUploadModal(false);
        setUploadFile(null);
        fetchContacts();
        alert(data.message);
      } else {
        alert(data.message || "Upload failed");
      }
    } catch (err) {
      alert("Network error");
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplate = () => {
    const csvContent = "data:text/csv;charset=utf-8,Name,PhoneNumber\nJohn Doe,628123456789\nJane Smith,628987654321";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "contacts_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleSelectAll = () => {
    if (selectedContacts.length === filteredContacts.length) {
      setSelectedContacts([]);
    } else {
      setSelectedContacts(filteredContacts.map(c => c.id));
    }
  };

  const toggleSelectContact = (id: string) => {
    setSelectedContacts(prev => 
      prev.includes(id) ? prev.filter(cId => cId !== id) : [...prev, id]
    );
  };

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.phoneNumber.includes(searchQuery)
  );

  const totalPages = Math.ceil(filteredContacts.length / itemsPerPage) || 1;
  const paginatedContacts = filteredContacts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Reset page to 1 when searching
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white tracking-tight">Contacts</h1>
        <div className="flex space-x-3">
          <Button variant="outline" onClick={() => setShowUploadModal(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Upload CSV
          </Button>
          <Button onClick={() => {
            setEditingContact(null);
            setName("");
            setPhoneNumber("");
            setShowModal(true);
          }}>Add Contact</Button>
        </div>
      </div>

      <div className="flex justify-between items-center bg-dark-surface p-4 rounded-xl border border-dark-border">
        <Input 
          placeholder="Search contacts..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-xs"
        />
        
        {selectedContacts.length > 0 && (
          <Button variant="outline" className="text-red-500 border-red-500/50 hover:bg-red-500/10" onClick={handleBulkDelete}>
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Selected ({selectedContacts.length})
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {filteredContacts.length === 0 ? (
            <p className="text-gray-400 text-center py-8">
              {contacts.length === 0 ? "Your address book is empty." : "No contacts match your search."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-dark-border">
                <thead className="bg-dark-surface">
                  <tr>
                    <th className="px-6 py-3 text-left w-12">
                      <input 
                        type="checkbox" 
                        className="rounded border-gray-600 bg-dark-bg focus:ring-brand"
                        checked={filteredContacts.length > 0 && selectedContacts.length === filteredContacts.length}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Phone Number</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Date Added</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-dark-bg divide-y divide-dark-border">
                  {paginatedContacts.map((contact) => (
                    <tr key={contact.id} className="hover:bg-dark-surface/50 transition-colors">
                      <td className="px-6 py-4">
                        <input 
                          type="checkbox" 
                          className="rounded border-gray-600 bg-dark-bg focus:ring-brand"
                          checked={selectedContacts.includes(contact.id)}
                          onChange={() => toggleSelectContact(contact.id)}
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-white font-medium">{contact.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300 font-mono">{contact.phoneNumber}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                        {new Date(contact.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                        <button 
                          onClick={() => {
                            setEditingContact(contact);
                            setName(contact.name);
                            setPhoneNumber(contact.phoneNumber);
                            setShowModal(true);
                          }}
                          className="text-brand hover:text-brand-300"
                          title="Edit Contact"
                        >
                          <Edit2 className="w-4 h-4 inline" />
                        </button>
                        <button 
                          onClick={() => handleDeleteContact(contact.id)}
                          className="text-red-500 hover:text-red-400"
                          title="Delete Contact"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Pagination Controls */}
      {filteredContacts.length > itemsPerPage && (
        <div className="flex justify-between items-center bg-dark-surface p-4 rounded-xl border border-dark-border">
          <p className="text-sm text-gray-400">
            Showing <span className="font-medium text-white">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-medium text-white">{Math.min(currentPage * itemsPerPage, filteredContacts.length)}</span> of <span className="font-medium text-white">{filteredContacts.length}</span> results
          </p>
          <div className="flex space-x-2">
            <Button 
              variant="outline" 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1"
            >
              Previous
            </Button>
            <Button 
              variant="outline" 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Modal for Add/Edit Contact */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-bg border border-dark-border rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">
                {editingContact ? "Edit Contact" : "Add Contact"}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Contact Name</label>
                <Input 
                  placeholder="e.g. John Doe" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">WhatsApp Number</label>
                <Input 
                  placeholder="e.g. 628123456789" 
                  value={phoneNumber} 
                  onChange={(e) => setPhoneNumber(e.target.value)} 
                />
                <p className="text-xs text-gray-500 mt-1">Include country code (e.g., 62 for Indonesia).</p>
              </div>
              <div className="pt-4 flex justify-end space-x-3">
                <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button onClick={handleSaveContact}>{editingContact ? "Save Changes" : "Add Contact"}</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Upload CSV */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-bg border border-dark-border rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">Upload Contacts (CSV)</h3>
              <button onClick={() => {
                setShowUploadModal(false);
                setUploadFile(null);
              }} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="text-sm text-gray-300">
                <p className="mb-2">Please upload a CSV file with two columns: <strong>Name</strong> and <strong>PhoneNumber</strong>.</p>
                <button onClick={downloadTemplate} className="text-brand hover:underline">
                  Download CSV Template
                </button>
              </div>
              
              <div className="border-2 border-dashed border-dark-border p-6 rounded-lg text-center">
                <input 
                  type="file" 
                  accept=".csv"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setUploadFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                  id="csv-upload"
                />
                <label htmlFor="csv-upload" className="cursor-pointer flex flex-col items-center">
                  <Upload className="w-8 h-8 text-gray-500 mb-2" />
                  <span className="text-brand font-medium">Click to browse file</span>
                  <span className="text-gray-500 text-xs mt-1">
                    {uploadFile ? uploadFile.name : "CSV files only"}
                  </span>
                </label>
              </div>

              <div className="pt-4 flex justify-end space-x-3">
                <Button variant="outline" onClick={() => {
                  setShowUploadModal(false);
                  setUploadFile(null);
                }}>Cancel</Button>
                <Button 
                  onClick={handleUploadCsv} 
                  disabled={!uploadFile || uploading}
                >
                  {uploading ? "Uploading..." : "Upload Contacts"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ApiKeys() {
  const [keys, setKeys] = useState<any[]>([]);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [showApiDocs, setShowApiDocs] = useState(false);

  const fetchData = async () => {
    try {
      // Fetch Keys
      const keysRes = await fetch("/api/keys", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const keysData = await keysRes.json();
      if (keysData.success) setKeys(keysData.data);

      // Fetch Sessions
      const sessionsRes = await fetch("/api/sessions", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const sessionsData = await sessionsRes.json();
      if (sessionsData.success) {
        const connectedSessions = sessionsData.sessions.filter((s: any) => s.status === 'CONNECTED');
        setSessions(connectedSessions);
        if (connectedSessions.length > 0 && !selectedSessionId) {
          setSelectedSessionId(connectedSessions[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleGenerate = async () => {
    if (!selectedSessionId) {
      alert("Please select a connected device first.");
      return;
    }
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}` 
      },
      body: JSON.stringify({ sessionId: selectedSessionId })
    });
    const data = await res.json();
    if (data.success) {
      setNewKey(data.apiKey);
      fetchData();
    } else {
      alert(data.message || "Failed to generate key");
    }
  };

  const handleRevoke = async (id: string) => {
    await fetch(`/api/keys/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    });
    fetchData();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white tracking-tight">Developer API</h1>
        <div className="flex space-x-3 items-center">
          <Button variant="outline" onClick={() => setShowApiDocs(true)}>View API Docs</Button>
          <select 
            className="bg-dark-surface border border-dark-border rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-brand text-sm"
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
          >
            {sessions.length === 0 ? (
              <option value="">No connected devices</option>
            ) : (
              sessions.map(s => (
                <option key={s.id} value={s.id}>{s.sessionName} ({s.phoneNumber})</option>
              ))
            )}
          </select>
          <Button onClick={handleGenerate} disabled={sessions.length === 0}>Generate New Key</Button>
        </div>
      </div>

      {newKey && (
        <Card className="border-brand/50 bg-brand/5">
          <CardContent className="p-6">
            <h3 className="text-lg font-medium text-brand mb-2">Save your new API Key</h3>
            <p className="text-sm text-gray-300 mb-4">
              This is the only time we will show you this key. Please copy it and store it safely.
            </p>
            <div className="flex items-center space-x-4">
              <code className="flex-1 bg-dark-bg p-3 rounded-md text-white font-mono break-all border border-dark-border">
                {newKey}
              </code>
              <Button onClick={() => {
                navigator.clipboard.writeText(newKey);
                setNewKey(null);
              }}>Copy & Close</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {keys.length === 0 ? (
            <p className="text-gray-400 text-center py-8">You haven't generated any API keys yet.</p>
          ) : (
            <table className="min-w-full divide-y divide-dark-border">
              <thead className="bg-dark-surface">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Key ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Target Device</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Created At</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-dark-bg divide-y divide-dark-border">
                {keys.map(key => (
                  <tr key={key.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-white font-mono">{key.id}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                      {key.session ? `${key.session.sessionName} (${key.session.phoneNumber || 'Unknown'})` : 'Unknown Device'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                      {new Date(key.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Button variant="danger" size="sm" onClick={() => handleRevoke(key.id)}>Revoke</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {showApiDocs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-dark-surface border border-dark-border rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto flex flex-col shadow-2xl">
            <div className="p-6 border-b border-dark-border flex justify-between items-center sticky top-0 bg-dark-surface z-10">
              <h2 className="text-xl font-bold text-white">API Documentation</h2>
              <button onClick={() => setShowApiDocs(false)} className="text-gray-400 hover:text-white transition-colors">
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <div className="p-6 space-y-8">
              {/* Introduction */}
              <section>
                <h3 className="text-lg font-semibold text-white mb-2">Overview</h3>
                <p className="text-gray-400 text-sm">
                  This API allows you to programmatically send WhatsApp messages using your connected devices. 
                  All requests must be authenticated using your <code className="text-brand">x-api-key</code> header.
                </p>
              </section>

              {/* Endpoint */}
              <section>
                <h3 className="text-lg font-semibold text-white mb-2">Endpoint</h3>
                <div className="bg-dark-bg border border-dark-border p-4 rounded-lg flex items-center space-x-4">
                  <Badge variant="success">POST</Badge>
                  <code className="text-white text-sm">https://reply.co.id/api/messages/send</code>
                </div>
              </section>

              {/* Headers */}
              <section>
                <h3 className="text-lg font-semibold text-white mb-2">Headers</h3>
                <table className="min-w-full divide-y divide-dark-border bg-dark-bg rounded-lg overflow-hidden border border-dark-border">
                  <thead className="bg-dark-surface">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-400">Key</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-400">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dark-border">
                    <tr>
                      <td className="px-4 py-3 text-sm text-brand font-mono">x-api-key</td>
                      <td className="px-4 py-3 text-sm text-gray-300">Your generated API Key</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-sm text-brand font-mono">Content-Type</td>
                      <td className="px-4 py-3 text-sm text-gray-300">application/json</td>
                    </tr>
                  </tbody>
                </table>
              </section>

              {/* Payload */}
              <section>
                <h3 className="text-lg font-semibold text-white mb-2">JSON Payload Schema</h3>
                <pre className="bg-dark-bg border border-dark-border p-4 rounded-lg text-sm text-gray-300 overflow-x-auto">
{`{
  "sessionId": "string (Required. The ID of your connected device)",
  "recipient": "string (Required. Phone number, e.g. '628123456789')",
  "message": "string (Required. The text message to send)"
}`}
                </pre>
              </section>

              {/* Code Examples */}
              <section>
                <h3 className="text-lg font-semibold text-white mb-4">Code Examples</h3>
                
                <div className="space-y-6">
                  {/* cURL */}
                  <div>
                    <h4 className="text-sm font-medium text-brand mb-2">cURL</h4>
                    <pre className="bg-dark-bg border border-dark-border p-4 rounded-lg text-sm text-gray-300 overflow-x-auto">
{`curl -X POST https://reply.co.id/api/messages/send \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY_HERE" \\
  -d '{
    "sessionId": "SESSION_ID_HERE",
    "recipient": "628123456789",
    "message": "Hello from API!"
  }'`}
                    </pre>
                  </div>

                  {/* Node.js */}
                  <div>
                    <h4 className="text-sm font-medium text-brand mb-2">Node.js (Fetch)</h4>
                    <pre className="bg-dark-bg border border-dark-border p-4 rounded-lg text-sm text-gray-300 overflow-x-auto">
{`const sendWhatsAppMessage = async () => {
  const response = await fetch('https://reply.co.id/api/messages/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': 'YOUR_API_KEY_HERE'
    },
    body: JSON.stringify({
      sessionId: 'SESSION_ID_HERE',
      recipient: '628123456789',
      message: 'Hello from Node.js API!'
    })
  });
  
  const data = await response.json();
  console.log(data);
};

sendWhatsAppMessage();`}
                    </pre>
                  </div>

                  {/* PHP */}
                  <div>
                    <h4 className="text-sm font-medium text-brand mb-2">PHP (cURL)</h4>
                    <pre className="bg-dark-bg border border-dark-border p-4 rounded-lg text-sm text-gray-300 overflow-x-auto">
{`<?php
$curl = curl_init();

curl_setopt_array($curl, array(
  CURLOPT_URL => 'https://reply.co.id/api/messages/send',
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_ENCODING => '',
  CURLOPT_MAXREDIRS => 10,
  CURLOPT_TIMEOUT => 0,
  CURLOPT_FOLLOWLOCATION => true,
  CURLOPT_HTTP_VERSION => CURL_HTTP_VERSION_1_1,
  CURLOPT_CUSTOMREQUEST => 'POST',
  CURLOPT_POSTFIELDS =>'{
    "sessionId": "SESSION_ID_HERE",
    "recipient": "628123456789",
    "message": "Hello from PHP API!"
}',
  CURLOPT_HTTPHEADER => array(
    'Content-Type: application/json',
    'x-api-key: YOUR_API_KEY_HERE'
  ),
));

$response = curl_exec($curl);
curl_close($curl);
echo $response;
`}
                    </pre>
                  </div>

                  {/* Python */}
                  <div>
                    <h4 className="text-sm font-medium text-brand mb-2">Python (Requests)</h4>
                    <pre className="bg-dark-bg border border-dark-border p-4 rounded-lg text-sm text-gray-300 overflow-x-auto">
{`import requests
import json

url = "https://reply.co.id/api/messages/send"

payload = json.dumps({
  "sessionId": "SESSION_ID_HERE",
  "recipient": "628123456789",
  "message": "Hello from Python API!"
})
headers = {
  'Content-Type': 'application/json',
  'x-api-key': 'YOUR_API_KEY_HERE'
}

response = requests.request("POST", url, headers=headers, data=payload)

print(response.text)`}
                    </pre>
                  </div>

                </div>
              </section>
            </div>
            
            <div className="p-6 border-t border-dark-border bg-dark-surface sticky bottom-0 z-10 flex justify-end">
              <Button onClick={() => setShowApiDocs(false)}>Close Documentation</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Billing() {
  const [packages, setPackages] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [subInfo, setSubInfo] = useState<any>({});
  const [appConfig, setAppConfig] = useState<any>({});
  
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<any>(null);
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const [paymentMethod, setPaymentMethod] = useState<'MANUAL' | 'DUITKU_QRIS'>('MANUAL');
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const configRes = await fetch('/api/app-config');
      const configData = await configRes.json();
      if (configData.success) setAppConfig(configData.data);

      const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      
      const pkgRes = await fetch('/api/packages', { headers });
      const pkgData = await pkgRes.json();
      if (pkgData.success) setPackages(pkgData.data);

      const txRes = await fetch('/api/transactions', { headers });
      const txData = await txRes.json();
      if (txData.success) setTransactions(txData.data);

      const sessionRes = await fetch('/api/sessions', { headers });
      const sessionData = await sessionRes.json();
      if (sessionData.success) {
        setSubInfo({
          packageName: sessionData.packageName,
          messageLimit: sessionData.messageLimit,
          addonMessageLimit: sessionData.addonMessageLimit,
          messagesSentThisCycle: sessionData.messagesSentThisCycle,
        });
      }
    } catch(err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleBuy = (pkg: any) => {
    setSelectedPackage(pkg);
    setProofImage(null);
    setQrCodeData(null);
    // Determine default payment method
    if (appConfig.PAYMENT_METHOD_DUITKU === 'true') {
      setPaymentMethod('DUITKU_QRIS');
    } else {
      setPaymentMethod('MANUAL');
    }
    setShowCheckout(true);
  };

  const submitTransaction = async () => {
    if (!selectedPackage) return;
    if (paymentMethod === 'MANUAL' && !proofImage) return;
    
    setSubmitting(true);
    
    const formData = new FormData();
    formData.append('packageId', selectedPackage.id);
    formData.append('amount', selectedPackage.priceMonthly.toString());
    formData.append('paymentMethod', paymentMethod);
    if (proofImage) {
      formData.append('proofImage', proofImage);
    }

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        if (paymentMethod === 'DUITKU_QRIS' && data.qrImageBase64) {
          setQrCodeData(data.qrImageBase64);
        } else {
          alert("Transaction submitted! Please wait for admin approval.");
          setShowCheckout(false);
          fetchData();
        }
      } else {
        alert(data.message || "Failed to submit transaction.");
      }
    } catch (err) {
      console.error(err);
      alert("Error submitting transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  const mainPackages = packages.filter(p => !p.isAddon);
  const addOnPackages = packages.filter(p => p.isAddon);

  const totalQuota = (subInfo.messageLimit || 0) + (subInfo.addonMessageLimit || 0);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-white tracking-tight">Billing & Upgrade</h1>
      
      {/* Current Plan Overview */}
      <Card className="bg-gradient-to-br from-dark-surface to-brand-900/10 border-brand/20">
        <CardHeader>
          <CardTitle className="text-brand-400">Current Subscription Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-black/30 p-4 rounded-xl border border-dark-border/50">
              <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Active Plan</p>
              <p className="text-2xl font-black text-white">{subInfo.packageName || 'Free'}</p>
            </div>
            <div className="bg-black/30 p-4 rounded-xl border border-dark-border/50">
              <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Usage / Total Limit</p>
              <p className="text-2xl font-black text-white">
                {subInfo.messagesSentThisCycle || 0} <span className="text-gray-500 text-lg">/ {totalQuota}</span>
              </p>
            </div>
            <div className="bg-black/30 p-4 rounded-xl border border-dark-border/50 flex flex-col justify-center items-start">
              <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Base: {subInfo.messageLimit || 0} | Add-on: {subInfo.addonMessageLimit || 0}</p>
              <div className="w-full bg-dark-bg h-3 rounded-full mt-2 overflow-hidden border border-dark-border">
                <div 
                  className={`h-full rounded-full ${((subInfo.messagesSentThisCycle || 0) / (totalQuota || 1)) > 0.9 ? 'bg-red-500' : 'bg-brand'}`} 
                  style={{ width: `${Math.min(100, ((subInfo.messagesSentThisCycle || 0) / (totalQuota || 1)) * 100)}%` }} 
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Packages */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4">Subscription Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {mainPackages.map(pkg => (
            <Card key={pkg.id} className="border-dark-border hover:border-brand/50 transition-all flex flex-col">
              <CardHeader>
                <CardTitle>{pkg.name}</CardTitle>
                <div className="text-3xl font-black text-white mt-2">Rp {parseFloat(pkg.priceMonthly).toLocaleString('id-ID')} <span className="text-sm font-normal text-gray-400">/ mo</span></div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                <ul className="space-y-3 mb-8 flex-1">
                  <li className="flex items-center text-gray-300">
                    <CheckCircle2 className="w-4 h-4 text-brand mr-2" /> {pkg.messageLimit.toLocaleString()} Messages
                  </li>
                  <li className="flex items-center text-gray-300">
                    <CheckCircle2 className="w-4 h-4 text-brand mr-2" /> {pkg.deviceLimit} Device(s)
                  </li>
                  {pkg.featureMediaAttachment && (
                    <li className="flex items-center text-gray-300">
                      <CheckCircle2 className="w-4 h-4 text-brand mr-2" /> Media Attachments
                    </li>
                  )}
                </ul>
                <Button className="w-full" onClick={() => handleBuy(pkg)}>Upgrade Now</Button>
              </CardContent>
            </Card>
          ))}
          {mainPackages.length === 0 && <p className="text-gray-400 text-sm">No subscription plans available at the moment.</p>}
        </div>
      </div>

      {/* Add-ons */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4">Add-ons (One-time)</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {addOnPackages.map(pkg => (
            <Card key={pkg.id} className="border-dark-border hover:border-brand/50 transition-all bg-dark-bg">
              <CardContent className="p-5">
                <h3 className="font-bold text-white mb-1">{pkg.name}</h3>
                <div className="text-xl font-black text-brand mb-3">Rp {parseFloat(pkg.priceMonthly).toLocaleString('id-ID')}</div>
                <div className="text-sm text-gray-400 mb-4 space-y-1">
                  {pkg.messageLimit > 0 && <div>+ {pkg.messageLimit.toLocaleString()} Messages</div>}
                  {pkg.deviceLimit > 0 && <div>+ {pkg.deviceLimit} Device(s)</div>}
                  {pkg.messageLimit === 0 && pkg.deviceLimit === 0 && <div>Custom Add-on</div>}
                </div>
                <Button variant="outline" className="w-full text-xs" onClick={() => handleBuy(pkg)}>Buy Add-on</Button>
              </CardContent>
            </Card>
          ))}
          {addOnPackages.length === 0 && <p className="text-gray-400 text-sm">No add-ons available at the moment.</p>}
        </div>
      </div>

      {/* Transaction History */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4">Transaction History</h2>
        <Card className="overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-gray-500">No transactions yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-dark-surface">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase">Package</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase">Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-dark-bg divide-y divide-dark-border">
                  {transactions.map(tx => (
                    <tr key={tx.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                        {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-white font-medium">
                        {tx.package?.name || 'Unknown Package'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-brand font-mono">
                        Rp {parseFloat(tx.amount).toLocaleString('id-ID')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-[10px] uppercase font-bold tracking-wider rounded-full ${
                          tx.status === 'APPROVED' ? 'bg-green-500/10 text-green-500' :
                          tx.status === 'REJECTED' ? 'bg-red-500/10 text-red-500' :
                          'bg-yellow-500/10 text-yellow-500'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Checkout Modal */}
      {showCheckout && selectedPackage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-dark-bg border border-dark-border p-6 rounded-xl w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">Complete Purchase</h3>
              <button onClick={() => setShowCheckout(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="bg-dark-surface p-4 rounded-lg mb-6 text-center">
              <p className="text-gray-400 text-sm mb-1">Total to Pay</p>
              <p className="text-3xl font-black text-brand">Rp {parseFloat(selectedPackage.priceMonthly).toLocaleString('id-ID')}</p>
            </div>

            {/* Payment Method Selector */}
            {(!qrCodeData) && (
              <div className="mb-6">
                <p className="text-sm text-gray-400 font-medium mb-3">Select Payment Method</p>
                <div className="grid grid-cols-2 gap-3">
                  {appConfig.PAYMENT_METHOD_DUITKU === 'true' && (
                    <div 
                      className={`border rounded-lg p-3 cursor-pointer text-center ${paymentMethod === 'DUITKU_QRIS' ? 'border-brand bg-brand/10 text-white' : 'border-dark-border text-gray-400 hover:bg-dark-surface'}`}
                      onClick={() => setPaymentMethod('DUITKU_QRIS')}
                    >
                      QRIS / E-Wallet (Otomatis)
                    </div>
                  )}
                  {appConfig.PAYMENT_METHOD_MANUAL === 'true' && (
                    <div 
                      className={`border rounded-lg p-3 cursor-pointer text-center ${paymentMethod === 'MANUAL' ? 'border-brand bg-brand/10 text-white' : 'border-dark-border text-gray-400 hover:bg-dark-surface'}`}
                      onClick={() => setPaymentMethod('MANUAL')}
                    >
                      Manual Transfer
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* QR Code Display for Duitku */}
            {paymentMethod === 'DUITKU_QRIS' && qrCodeData && (
              <div className="text-center space-y-4 mb-6">
                <h3 className="text-lg font-bold text-white">Scan to Pay</h3>
                <div className="bg-white p-4 inline-block rounded-xl">
                  <img src={qrCodeData} alt="QRIS" className="w-48 h-48 mx-auto" />
                </div>
                <p className="text-sm text-gray-400">Scan this QR code using your favorite E-Wallet or banking app.</p>
                <div className="flex justify-center space-x-4">
                  <Button variant="outline" onClick={() => { setShowCheckout(false); fetchData(); }}>Done / Check Status</Button>
                </div>
              </div>
            )}

            {/* Manual Transfer View */}
            {paymentMethod === 'MANUAL' && (
              <div className="space-y-4 mb-6">
                <div>
                  <p className="text-sm text-gray-400 font-medium mb-2">1. Transfer to this Bank Account:</p>
                  <div className="bg-black/50 p-3 rounded border border-dark-border flex items-center justify-between">
                    <span className="font-mono text-white tracking-wider">{appConfig.PAYMENT_BANK_ACCOUNT || 'BCA - 1234567890'}</span>
                    <span className="text-xs text-brand font-bold bg-brand/10 px-2 py-1 rounded">{appConfig.PAYMENT_BANK_NAME || 'PT WA Notif'}</span>
                  </div>
                </div>
                
                <div>
                  <p className="text-sm text-gray-400 font-medium mb-2">2. Upload Proof of Payment:</p>
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-dark-border rounded-lg cursor-pointer hover:bg-dark-surface transition-colors">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-8 h-8 text-gray-500 mb-2" />
                      <p className="text-sm text-gray-400">
                        {proofImage ? proofImage.name : "Click to upload proof (JPG/PNG)"}
                      </p>
                    </div>
                    <input 
                      type="file" 
                      className="hidden" 
                      accept="image/*"
                      onChange={(e) => setProofImage(e.target.files ? e.target.files[0] : null)}
                    />
                  </label>
                </div>
              </div>
            )}

            {!qrCodeData && (
              <Button 
                className="w-full" 
                onClick={submitTransaction} 
                disabled={(paymentMethod === 'MANUAL' && !proofImage) || submitting}
              >
                {submitting ? "Processing..." : (paymentMethod === 'MANUAL' ? "Submit Payment Proof" : "Generate QR Code")}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function UserSettings() {
  const [profile, setProfile] = useState({ email: "", companyName: "", webhookUrl: "" });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  useEffect(() => {
    fetch('/api/profile', {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
    .then(r => r.json())
    .then(data => {
      if (data.success && data.data) {
        setProfile({ 
          email: data.data.email, 
          companyName: data.data.companyName || "",
          webhookUrl: data.data.webhookUrl || ""
        });
      }
    });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage("");
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ 
          companyName: profile.companyName,
          webhookUrl: profile.webhookUrl
        })
      });
      const data = await res.json();
      if (data.success) {
        setProfileMessage("Profile updated successfully!");
      } else {
        setProfileMessage(data.message || "Failed to update profile.");
      }
    } catch (err) {
      setProfileMessage("An error occurred.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordMessage("");
    
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMessage("New passwords do not match.");
      setSavingPassword(false);
      return;
    }

    try {
      const res = await fetch('/api/profile/password', {
        method: 'PUT',
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}` 
        },
        body: JSON.stringify({ 
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        })
      });
      const data = await res.json();
      if (data.success) {
        setPasswordMessage("success: Password updated successfully!");
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      } else {
        setPasswordMessage(data.message || "Failed to update password.");
      }
    } catch (err) {
      setPasswordMessage("An error occurred.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-2xl font-bold text-white tracking-tight">Account Settings</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Profile Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileMessage && (
                <div className={`p-3 text-sm rounded-md border ${profileMessage.includes("success") ? "bg-brand/10 text-brand border-brand/20" : "bg-red-900/20 text-red-400 border-red-900/50"}`}>
                  {profileMessage.replace('success: ', '')}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Email Address</label>
                <Input value={profile.email} disabled className="opacity-50" />
                <p className="text-xs text-gray-500 mt-1">Email cannot be changed.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Company Name</label>
                <Input 
                  value={profile.companyName} 
                  onChange={e => setProfile({...profile, companyName: e.target.value})} 
                  placeholder="e.g. My Awesome Business"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Webhook URL</label>
                <Input 
                  type="url"
                  value={profile.webhookUrl} 
                  onChange={e => setProfile({...profile, webhookUrl: e.target.value})} 
                  placeholder="https://your-domain.com/webhook"
                />
                <p className="text-xs text-gray-500 mt-1">Receive POST callbacks on message delivery status.</p>
              </div>
              <Button type="submit" variant="primary" disabled={savingProfile} className="w-full">
                {savingProfile ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePassword} className="space-y-4">
              {passwordMessage && (
                <div className={`p-3 text-sm rounded-md border ${passwordMessage.includes("success") ? "bg-brand/10 text-brand border-brand/20" : "bg-red-900/20 text-red-400 border-red-900/50"}`}>
                  {passwordMessage.replace('success: ', '')}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Current Password</label>
                <Input 
                  type="password" 
                  required
                  value={passwordForm.currentPassword} 
                  onChange={e => setPasswordForm({...passwordForm, currentPassword: e.target.value})} 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">New Password</label>
                <Input 
                  type="password" 
                  required
                  value={passwordForm.newPassword} 
                  onChange={e => setPasswordForm({...passwordForm, newPassword: e.target.value})} 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Confirm New Password</label>
                <Input 
                  type="password" 
                  required
                  value={passwordForm.confirmPassword} 
                  onChange={e => setPasswordForm({...passwordForm, confirmPassword: e.target.value})} 
                />
              </div>
              <Button type="submit" variant="primary" disabled={savingPassword} className="w-full">
                {savingPassword ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
