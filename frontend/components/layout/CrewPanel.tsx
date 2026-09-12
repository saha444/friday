'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  MessageSquare,
  Send,
  Hash,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';

type RightTab = 'members' | 'chat';

interface CrewPanelProps {
  width?: number;
}

export default function CrewPanel({ width }: CrewPanelProps) {
  const { activeBand, user, setIsHomeView, setActiveDmUser } = useWorkspaceStore();
  const [activeTab, setActiveTab] = useState<RightTab>('members');
  const [members, setMembers] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [activeChannel, setActiveChannel] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (!activeBand) return;
    loadBandMembersAndChat();
  }, [activeBand]);

  useEffect(() => {
    if (activeChannel) {
      loadChannelMessages(activeChannel.id);
    }
  }, [activeChannel]);

  async function loadBandMembersAndChat() {
    if (!activeBand) return;
    try {
      const [membersRes, channelsRes] = await Promise.all([
        api.get(`/bands/${activeBand.id}/members`).catch(() => []),
        api.get(`/bands/${activeBand.id}/chat/channels`).catch(() => []),
      ]);
      setMembers(membersRes || []);
      setChannels(channelsRes || []);
      if (channelsRes && channelsRes.length > 0) {
        setActiveChannel(channelsRes[0]);
      }
    } catch (err) {
      console.error('Failed to load band members or chat', err);
    }
  }

  async function loadChannelMessages(channelId: string) {
    try {
      const msgs = await api.get(`/chat/channels/${channelId}/messages`);
      setMessages(msgs || []);
    } catch (err) {
      console.error('Failed to load channel messages', err);
    }
  }

  async function handleSendChatMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChannel || !chatInput.trim() || isSending) return;
    setIsSending(true);
    try {
      const newMsg = await api.post(`/chat/channels/${activeChannel.id}/messages`, {
        content: chatInput.trim(),
      });
      setMessages([...messages, newMsg]);
      setChatInput('');
    } catch (err: any) {
      alert(`Chat error: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  }

  function handleStartDmWithMember(targetUser: any) {
    setActiveDmUser(targetUser);
    setIsHomeView(true);
  }

  // Group members by role
  const leads = members.filter((m) => m.role === 'CREW_LEAD' || m.role === 'ADMIN');
  const engineers = members.filter((m) => m.role === 'MEMBER' || m.role === 'ENGINEER');
  const clients = members.filter((m) => m.role === 'CLIENT');

  return (
    <aside
      style={{ width: width ? `${width}px` : undefined }}
      className="w-64 bg-[#080808] border-l border-[#1a1a1a] flex flex-col shrink-0 select-none overflow-hidden font-inconsolata"
    >
      {/* Header Tabs: Members vs Live Chat */}
      <div className="h-12 border-b border-[#1a1a1a] px-3 flex items-center justify-between bg-[#0e0e0e] shrink-0">
        <div className="flex items-center space-x-1.5 w-full bg-[#141414] p-1 rounded-lg border border-[#222222]">
          <button
            onClick={() => setActiveTab('members')}
            className={`flex-1 py-1.5 rounded text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all ${
              activeTab === 'members'
                ? 'bg-[#242424] text-white shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Crew ({members.length || 1})</span>
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            className={`flex-1 py-1.5 rounded text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all ${
              activeTab === 'chat'
                ? 'bg-[#242424] text-white shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Crew Chat</span>
          </button>
        </div>
      </div>

      {/* MEMBERS TAB */}
      {activeTab === 'members' && (
        <div className="flex-1 p-3 overflow-y-auto space-y-4">
          {/* Leads */}
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block px-1">
              Crew Leads — {leads.length > 0 ? leads.length : 1}
            </span>
            {leads.length > 0 ? (
              leads.map((m) => (
                <div
                  key={m.id}
                  onClick={() => handleStartDmWithMember(m.user)}
                  className="px-2.5 py-2 rounded-lg hover:bg-[#161616] flex items-center space-x-2.5 cursor-pointer group transition-colors"
                >
                  <div className="relative shrink-0">
                    <img
                      src={m.user?.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${m.user?.username}`}
                      alt={m.user?.displayName}
                      className="w-8 h-8 rounded-full border border-zinc-700"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#080808]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{m.user?.displayName}</p>
                    <p className="text-xs text-zinc-400 truncate">Core Architect</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-2.5 py-2 rounded-lg hover:bg-[#161616] flex items-center space-x-2.5 cursor-pointer">
                <div className="relative shrink-0">
                  <img
                    src={user?.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=admin`}
                    alt="Admin"
                    className="w-8 h-8 rounded-full border border-zinc-700"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#080808]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{user?.displayName || 'Lead Architect'}</p>
                  <p className="text-xs text-zinc-400 truncate">Online • Planning</p>
                </div>
              </div>
            )}
          </div>

          {/* Engineers */}
          {engineers.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block px-1">
                Engineers — {engineers.length}
              </span>
              {engineers.map((m) => (
                <div
                  key={m.id}
                  onClick={() => handleStartDmWithMember(m.user)}
                  className="px-2.5 py-2 rounded-lg hover:bg-[#161616] flex items-center space-x-2.5 cursor-pointer group transition-colors"
                >
                  <div className="relative shrink-0">
                    <img
                      src={m.user?.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${m.user?.username}`}
                      alt={m.user?.displayName}
                      className="w-8 h-8 rounded-full border border-zinc-700"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#080808]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-zinc-200 truncate">{m.user?.displayName}</p>
                    <p className="text-xs text-zinc-500 truncate">Engineer</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Clients */}
          {clients.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider block px-1">
                Clients — {clients.length}
              </span>
              {clients.map((m) => (
                <div
                  key={m.id}
                  onClick={() => handleStartDmWithMember(m.user)}
                  className="px-2.5 py-2 rounded-lg hover:bg-[#161616] flex items-center space-x-2.5 cursor-pointer group transition-colors"
                >
                  <div className="relative shrink-0">
                    <img
                      src={m.user?.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${m.user?.username}`}
                      alt={m.user?.displayName}
                      className="w-8 h-8 rounded-full border border-zinc-700"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-sky-400 border-2 border-[#080808]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-zinc-200 truncate">{m.user?.displayName}</p>
                    <p className="text-xs text-zinc-500 truncate">Client Stakeholder</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BAND CHAT TAB */}
      {activeTab === 'chat' && (
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {channels.length > 0 && (
            <div className="px-3 py-2 border-b border-[#1a1a1a] flex items-center space-x-1.5 text-xs text-zinc-300 font-mono bg-[#0c0c0c]">
              <Hash className="w-3.5 h-3.5 text-zinc-500" />
              <span className="truncate">{activeChannel?.name || 'general'}</span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className="space-y-1 select-text">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-white text-xs">
                    {msg.author?.displayName || 'Teammate'}
                  </span>
                  <span className="text-xs text-zinc-500 font-mono">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="text-zinc-300 text-sm leading-relaxed bg-[#121212] p-2.5 rounded-lg border border-[#202020]">
                  {msg.content}
                </div>
              </div>
            ))}

            {messages.length === 0 && (
              <p className="text-zinc-500 text-center py-8 text-sm italic">
                No messages in #{activeChannel?.name || 'general'} yet.
              </p>
            )}
          </div>

          {/* Composer */}
          <form onSubmit={handleSendChatMessage} className="p-2.5 border-t border-[#1a1a1a] bg-[#0c0c0c] shrink-0">
            <div className="relative flex items-center">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Message #${activeChannel?.name || 'general'}...`}
                className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 pr-10"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isSending}
                className="absolute right-2 p-1 rounded text-zinc-400 hover:text-white disabled:opacity-30 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
