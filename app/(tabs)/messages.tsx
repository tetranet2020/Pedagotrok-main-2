import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { Conversation, Message, Profile, Livre } from '@/types/supabase';
import { ArrowLeft, Send } from 'lucide-react-native';

type ConvWithDetails = Conversation & {
  livres?: Livre;
  demandeur?: Profile;
  proprietaire?: Profile;
  lastMessage?: string;
  lastDate?: string;
  unreadCount?: number;
};

export default function MessagesScreen() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConvWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('conversations')
      .select('*, livres(*), demandeur:profiles!conversations_demandeur_id_fkey(*), proprietaire:profiles!conversations_proprietaire_id_fkey(*)')
      .or(`demandeur_id.eq.${user.id},proprietaire_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (data) {
      const convsWithMessages = await Promise.all(
        data.map(async (conv) => {
          const { data: msgs } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', conv.id)
            .order('created_at', { ascending: false })
            .limit(1);

          const { count } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', conv.id)
            .eq('lu', false)
            .neq('sender_id', user.id);

          return {
            ...conv,
            lastMessage: msgs?.[0]?.contenu || '',
            lastDate: msgs?.[0]?.created_at || conv.created_at,
            unreadCount: count || 0,
          };
        })
      );
      setConversations(convsWithMessages);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = async (convId: string) => {
    const { data } = await supabase
      .from('messages')
      .select('*, profiles(*)')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    if (data) setMessages(data);

    // Mark as read
    if (user) {
      await supabase
        .from('messages')
        .update({ lu: true })
        .eq('conversation_id', convId)
        .neq('sender_id', user.id)
        .eq('lu', false);
    }
  };

  const openConversation = (convId: string) => {
    setActiveConv(convId);
    setMessages([]);
    loadMessages(convId);
  };

  const sendMessage = async () => {
    if (!newMsg.trim() || !activeConv || !user) return;
    setSending(true);
    const { error } = await supabase.from('messages').insert({
      conversation_id: activeConv,
      sender_id: user.id,
      contenu: newMsg.trim(),
      lu: false,
    });
    if (!error) {
      setNewMsg('');
      loadMessages(activeConv);
    }
    setSending(false);
  };

  const getOtherUser = (conv: ConvWithDetails): Profile | undefined => {
    if (!user) return undefined;
    return conv.demandeur_id === user.id ? conv.proprietaire : conv.demandeur;
  };

  const activeConvData = conversations.find((c) => c.id === activeConv);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F4831F" />
      </View>
    );
  }

  // Chat view
  if (activeConv && activeConvData) {
    const otherUser = getOtherUser(activeConvData);
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={() => setActiveConv(null)} style={styles.backBtn}>
            <ArrowLeft size={22} color="#2C3E50" />
          </TouchableOpacity>
          <View style={styles.chatHeaderInfo}>
            <Text style={styles.chatHeaderName}>
              {otherUser?.prenom} {otherUser?.nom}
            </Text>
            <Text style={styles.chatHeaderBook} numberOfLines={1}>
              {activeConvData.livres?.titre}
            </Text>
          </View>
        </View>

        <KeyboardAvoidingView
          style={styles.chatContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={90}
        >
          <FlatList
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.messagesList}
            renderItem={({ item }) => {
              const isMine = item.sender_id === user?.id;
              return (
                <View
                  style={[
                    styles.messageBubble,
                    isMine ? styles.messageMine : styles.messageOther,
                  ]}
                >
                  <Text style={[styles.messageText, isMine && styles.messageTextMine]}>
                    {item.contenu}
                  </Text>
                  <Text style={[styles.messageTime, isMine && styles.messageTimeMine]}>
                    {new Date(item.created_at).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              );
            }}
          />

          <View style={styles.inputRow}>
            <TextInput
              style={styles.msgInput}
              placeholder="Écrire un message..."
              placeholderTextColor="#999"
              value={newMsg}
              onChangeText={setNewMsg}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!newMsg.trim() || sending) && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!newMsg.trim() || sending}
            >
              <Send size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Conversation list
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Messages</Text>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Aucune conversation</Text>
          </View>
        }
        renderItem={({ item }) => {
          const other = getOtherUser(item);
          return (
            <TouchableOpacity
              style={styles.convCard}
              onPress={() => openConversation(item.id)}
              activeOpacity={0.7}
            >
              <View style={styles.convAvatar}>
                <Text style={styles.convAvatarText}>
                  {other?.prenom?.[0]?.toUpperCase() || '?'}
                </Text>
              </View>
              <View style={styles.convInfo}>
                <View style={styles.convTopRow}>
                  <Text style={styles.convName}>
                    {other?.prenom} {other?.nom}
                  </Text>
                  {item.lastDate && (
                    <Text style={styles.convDate}>
                      {new Date(item.lastDate).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </Text>
                  )}
                </View>
                <Text style={styles.convBook} numberOfLines={1}>
                  {item.livres?.titre}
                </Text>
                {item.lastMessage ? (
                  <Text style={styles.convLastMsg} numberOfLines={1}>
                    {item.lastMessage}
                  </Text>
                ) : null}
              </View>
              {item.unreadCount ? (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{item.unreadCount}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F8FA',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2C3E50',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  convAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2C3E50',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  convAvatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  convInfo: {
    flex: 1,
  },
  convTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  convName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
  },
  convDate: {
    fontSize: 12,
    color: '#95A5A6',
  },
  convBook: {
    fontSize: 13,
    color: '#F4831F',
    marginTop: 2,
    fontWeight: '500',
  },
  convLastMsg: {
    fontSize: 13,
    color: '#95A5A6',
    marginTop: 2,
  },
  unreadBadge: {
    backgroundColor: '#F4831F',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    paddingHorizontal: 6,
  },
  unreadText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#95A5A6',
  },
  // Chat styles
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E8ECF0',
  },
  backBtn: {
    padding: 4,
    marginRight: 12,
  },
  chatHeaderInfo: {
    flex: 1,
  },
  chatHeaderName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
  },
  chatHeaderBook: {
    fontSize: 13,
    color: '#F4831F',
    marginTop: 1,
  },
  chatContainer: {
    flex: 1,
  },
  messagesList: {
    padding: 16,
    paddingBottom: 8,
    flexGrow: 1,
  },
  messageBubble: {
    maxWidth: '75%',
    padding: 10,
    borderRadius: 16,
    marginBottom: 8,
  },
  messageMine: {
    alignSelf: 'flex-end',
    backgroundColor: '#F4831F',
    borderBottomRightRadius: 4,
  },
  messageOther: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E8ECF0',
  },
  messageText: {
    fontSize: 14,
    color: '#2C3E50',
    lineHeight: 20,
  },
  messageTextMine: {
    color: '#fff',
  },
  messageTime: {
    fontSize: 10,
    color: '#95A5A6',
    marginTop: 4,
    textAlign: 'right',
  },
  messageTimeMine: {
    color: 'rgba(255,255,255,0.7)',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E8ECF0',
    gap: 8,
  },
  msgInput: {
    flex: 1,
    backgroundColor: '#F7F8FA',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 80,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F4831F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
