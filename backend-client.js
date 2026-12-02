/* TrendPulse Supabase client bridge.
 * Loads after the Supabase v2 browser bundle and supabase-config.js.
 * The publishable key is designed for browser use; database RLS is the security boundary.
 */
(function () {
  'use strict';

  const configured = Boolean(
    window.TRENDPULSE_SUPABASE_URL &&
    window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY
  );

  if (!configured || !window.supabase) {
    window.TPBackend = {
      ready: false,
      reason: 'Add your Supabase project URL and publishable key to supabase-config.js.',
    };
    return;
  }

  const client = window.supabase.createClient(
    window.TRENDPULSE_SUPABASE_URL,
    window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: { eventsPerSecond: 8 },
      },
    }
  );

  const currentUser = async () => {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    return data.user;
  };

  const requireUser = async () => {
    const user = await currentUser();
    if (!user) throw new Error('Please sign in first.');
    return user;
  };

  window.TPBackend = {
    ready: true,
    client,
    currentUser,
    signUp: async (email, password, displayName) =>
      client.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      }),
    signIn: (email, password) =>
      client.auth.signInWithPassword({ email, password }),
    signInWithGoogle: () => client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // Always return OAuth users to the published GitHub Pages site.
        // This prevents a local preview hostname (localhost) becoming the callback.
        redirectTo: 'https://adeyemilukman495-netizen.github.io/Trendplus-/profile.html',
      },
    }),
    resetPassword: email => client.auth.resetPasswordForEmail(email, { redirectTo: 'https://adeyemilukman495-netizen.github.io/Trendplus-/profile.html' }),
    signOut: () => client.auth.signOut(),
    updatePassword: async password => {
      await requireUser();
      const value = String(password || '');
      if (value.length < 8) throw new Error('Use at least 8 characters for your new password.');
      const { data, error } = await client.auth.updateUser({ password: value });
      if (error) throw error;
      return data.user;
    },
    onAuthChange: callback =>
      client.auth.onAuthStateChange((_event, session) => callback(session?.user || null)),

    getProfile: async userId => {
      const user = userId ? null : await requireUser();
      const id = userId || user.id;
      const { data, error } = await client.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (data) return data;

      // Recover accounts whose auth user exists but whose profile row was not
      // created by the database trigger (for example, an older partial setup).
      const authUser = user || (await client.auth.getUser()).data.user;
      if (!authUser) throw new Error('Please sign in again to create your profile.');
      const displayName = String(authUser.user_metadata?.display_name || authUser.user_metadata?.full_name || 'TrendPulse member').trim().slice(0, 40);
      const username = 'member_' + authUser.id.replace(/-/g, '').slice(0, 10);
      const { data: created, error: createError } = await client.from('profiles')
        .upsert({ id, username, display_name: displayName, bio: '' }, { onConflict: 'id' })
        .select('*').single();
      if (createError) throw createError;
      return created;
    },
    saveProfile: async values => {
      const user = await requireUser();
      const payload = {
        id: user.id,
        display_name: String(values.display_name || '').trim().slice(0, 40),
        username: String(values.username || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24),
        bio: String(values.bio || '').trim().slice(0, 240),
        updated_at: new Date().toISOString(),
      };
      if (!payload.display_name) throw new Error('Display name is required.');
      if (!payload.username || payload.username.length < 3) throw new Error('Choose a username with at least 3 letters or numbers.');
      // The profile is loaded (or recovered) before editing. Pin the upsert
      // conflict target to the auth user's primary key so edits update the
      // existing row rather than relying on PostgREST conflict inference.
      // Update the existing profile row first. This avoids an upsert taking
      // the INSERT path (and failing when only the UPDATE policy is applicable).
      const { data: updated, error: updateError } = await client.from('profiles')
        .update({
          display_name: payload.display_name,
          username: payload.username,
          bio: payload.bio,
          updated_at: payload.updated_at,
        })
        .eq('id', user.id)
        .select('id,display_name,username,bio,avatar_url,updated_at')
        .maybeSingle();
      if (updateError?.code === '23505') throw new Error('That username is already taken. Please choose another one.');
      if (updateError) throw updateError;
      if (updated) return updated;

      // Older accounts may have no profile row; insert only in that case.
      const { data: created, error: insertError } = await client.from('profiles')
        .insert(payload)
        .select('id,display_name,username,bio,avatar_url,updated_at')
        .single();
      if (insertError?.code === '23505') throw new Error('That username is already taken. Please choose another one.');
      if (insertError) throw insertError;
      return created;
    },

    getSocialProfileStats: async userId => {
      const [followers, following, authoredShorts] = await Promise.all([
        client.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followed_id', userId),
        client.from('follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', userId),
        client.from('shorts').select('id', { count: 'exact' }).eq('author_id', userId)
      ]);
      if (followers.error) throw followers.error;
      if (following.error) throw following.error;
      if (authoredShorts.error) throw authoredShorts.error;
      const shortIds = (authoredShorts.data || []).map(row => row.id);
      let likes = 0;
      if (shortIds.length) {
        const result = await client.from('short_likes').select('short_id', { count: 'exact', head: true }).in('short_id', shortIds);
        if (result.error) throw result.error;
        likes = result.count || 0;
      }
      return { followers: followers.count || 0, following: following.count || 0, likes, shorts: authoredShorts.count || 0 };
    },

    getGroupRooms: async () => {
      const { data, error } = await client.from('group_rooms')
        .select('id,name,slug,description,category,created_at,updated_at,created_by,group_room_members(count)')
        .eq('is_archived', false)
        .not('created_by', 'is', null)
        .order('name');
      if (error) throw error;
      return data || [];
    },
    createGroupRoom: async values => {
      await requireUser();
      const name=String(values.name||'').trim();
      const description=String(values.description||'').trim();
      const category=String(values.category||'General').trim();
      const {data,error}=await client.rpc('create_group_room',{
        room_name:name,room_description:description,room_category:category
      });
      if(error)throw error;
      // The SQL RPC returns a group_rooms composite row (not a UUID).
      // Accept a UUID too for compatibility with older deployed function versions.
      const returned=Array.isArray(data)?data[0]:data;
      const roomId=typeof returned==='string'?returned:returned?.id;
      if(!roomId)throw new Error('Community was created, but its room details could not be loaded. Refresh and check your community list.');
      const {data:room, error:roomError}=await client.from('group_rooms')
        .select('id,name,slug,description,category,created_at,updated_at,created_by,group_room_members(count)')
        .eq('id',roomId).single();
      if(roomError)throw roomError;
      window.TPAnalytics?.trackAction?.('community_create');
      return room;
    },
    getGroupRoomMemberships: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('group_room_members')
        .select('room_id').eq('user_id', user.id);
      if (error) throw error;
      return (data || []).map(row => row.room_id);
    },
    joinGroupRoom: async roomId => {
      const { data, error } = await client.rpc('join_group_room', { room_uuid: roomId });
      if (error) throw error;
      window.TPAnalytics?.capture?.('community_joined',{room_id:roomId});
      return data;
    },
    getGroupMessages: async roomId => {
      // Fetch the newest 150 messages, then restore chronological display order.
      const { data, error } = await client.from('group_messages')
        .select('id,room_id,sender_id,body,created_at,profiles!group_messages_sender_id_fkey(display_name,username,avatar_url)')
        .eq('room_id', roomId).order('created_at', { ascending: false }).limit(150);
      if (error) throw error;
      return (data || []).reverse();
    },
    sendGroupMessage: async (roomId, body) => {
      const user = await requireUser();
      const text = String(body || '').trim().slice(0, 4000);
      if (!text) throw new Error('Write a message first.');
      const { data, error } = await client.from('group_messages')
        .insert({ room_id: roomId, sender_id: user.id, body: text })
        .select('id,room_id,sender_id,body,created_at,profiles!group_messages_sender_id_fkey(display_name,username,avatar_url)')
        .single();
      if (error) throw error;
      window.TPAnalytics?.capture?.('community_message_sent',{room_id:roomId,message_length:text.length});
      return data;
    },
    subscribeGroupRoom: async (roomId, handlers = {}) => {
      const user = await requireUser();
      const channel = client.channel('trendpulse-group-' + roomId, {
        config: { presence: { key: user.id } },
      });
      channel.on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'group_messages',
        filter: 'room_id=eq.' + roomId,
      }, payload => handlers.onMessage && handlers.onMessage(payload.new));
      channel.on('presence', { event: 'sync' }, () => {
        if (handlers.onPresence) handlers.onPresence(Object.keys(channel.presenceState()).length);
      });
      channel.on('broadcast', { event: 'typing' }, payload => {
        if (payload.payload?.user_id !== user.id && handlers.onTyping) handlers.onTyping(payload.payload);
      });
      const status = await new Promise(resolve => {
        let settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(value);
        };
        const timer = setTimeout(() => finish('TIMED_OUT'), 10000);
        channel.subscribe(async state => {
          if (state === 'SUBSCRIBED') {
            try {
              await channel.track({ user_id: user.id, online_at: new Date().toISOString() });
              finish(state);
            } catch (error) {
              console.warn('Community presence could not be published:', error);
              finish('CHANNEL_ERROR');
            }
          } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
            finish(state);
          }
        });
      });
      return { channel, status };
    },
    sendGroupTyping: async (channel, typing) => {
      const user = await requireUser();
      return channel.send({ type: 'broadcast', event: 'typing', payload: { user_id: user.id, typing: !!typing } });
    },
    leaveGroupRoom: channel => client.removeChannel(channel),

    getPosts: async () => {
      const { data, error } = await client
        .from('posts')
        .select('*, profiles!posts_author_id_fkey(display_name, username, avatar_url)')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    createPost: async values => {
      const user = await requireUser();
      const { data, error } = await client.from('posts').insert({
        author_id: user.id,
        category: values.category || 'General',
        content: String(values.content || '').trim().slice(0, 2000),
        media_url: values.media_url || null,
      }).select().single();
      if (error) throw error;
      window.TPAnalytics?.trackAction?.('community_post');
      return data;
    },
    getComments: async postId => {
      const { data, error } = await client
        .from('comments')
        .select('*, profiles!comments_author_id_fkey(display_name, username, avatar_url)')
        .eq('post_id', postId)
        .order('created_at');
      if (error) throw error;
      return data;
    },
    addComment: async (postId, content) => {
      const user = await requireUser();
      const { data, error } = await client.from('comments').insert({
        post_id: postId,
        author_id: user.id,
        content: String(content || '').trim().slice(0, 1000),
      }).select().single();
      if (error) throw error;
      window.TPAnalytics?.trackAction?.('community_comment');
      return data;
    },
    toggleLike: async postId => {
      const user = await requireUser();
      const { data: existing, error: readError } = await client
        .from('post_likes').select('post_id')
        .eq('post_id', postId).eq('user_id', user.id).maybeSingle();
      if (readError) throw readError;
      if (existing) {
        const { error } = await client.from('post_likes').delete()
          .eq('post_id', postId).eq('user_id', user.id);
        if (error) throw error;
        return false;
      }
      const { error } = await client.from('post_likes').insert({ post_id: postId, user_id: user.id });
      if (error) throw error;
      return true;
    },

    getWatchlist: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('watchlist').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    addWatchlist: async values => {
      const user = await requireUser();
      const { data, error } = await client.from('watchlist').insert({
        user_id: user.id,
        external_id: values.external_id || null,
        title: String(values.title || '').trim().slice(0, 160),
        media_type: values.media_type || 'Other',
        poster_url: values.poster_url || null,
      }).select().single();
      if (error) throw error;
      return data;
    },
    updateWatchStatus: async (id, status) => {
      const user = await requireUser();
      const { data, error } = await client.from('watchlist').update({ status }).eq('id', id).eq('user_id', user.id).select().single();
      if (error) throw error;
      return data;
    },
    removeWatchlist: async id => {
      const user = await requireUser();
      const { error } = await client.from('watchlist').delete().eq('id', id).eq('user_id', user.id);
      if (error) throw error;
    },

    // Public creator-service marketplace. RLS enforces ownership in the database.
    getEarnServices: async (search = '', category = '') => {
      let query = client.from('earn_services')
        .select('id, seller_id, title, category, description, starting_price, currency, created_at, profiles!earn_services_seller_id_fkey(username, display_name, avatar_url)')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(60);
      const term = String(search || '').trim().slice(0, 70);
      if (term) query = query.ilike('title', '%' + term.replace(/[%,]/g, '') + '%');
      if (category && category !== 'All') query = query.eq('category', category);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    getMyEarnServices: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('earn_services')
        .select('id, seller_id, title, category, description, starting_price, currency, status, created_at')
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data || [];
    },
    createEarnService: async values => {
      const user = await requireUser();
      const title = String(values.title || '').trim();
      const description = String(values.description || '').trim();
      const price = Number(values.starting_price);
      const categories = ['Video editing','Graphic design','Writing','Photography','Tutoring','Other'];
      const category = categories.includes(values.category) ? values.category : 'Other';
      if (title.length < 3 || title.length > 70) throw new Error('Service title must be 3–70 characters.');
      if (!description || description.length > 400) throw new Error('Add a description of up to 400 characters.');
      if (!Number.isFinite(price) || price < 0 || price > 100000000) throw new Error('Enter a valid starting price.');
      const { data, error } = await client.from('earn_services').insert({
        seller_id: user.id, title, category, description, starting_price: price, currency: 'NGN', status: 'active'
      }).select().single();
      if (error) throw error;
      return data;
    },
    updateEarnService: async (id, values) => {
      const user = await requireUser();
      const patch = {};
      if (values.status && ['active','paused'].includes(values.status)) patch.status = values.status;
      if (values.title !== undefined) patch.title = String(values.title).trim().slice(0,70);
      if (values.description !== undefined) patch.description = String(values.description).trim().slice(0,400);
      const { data, error } = await client.from('earn_services').update(patch)
        .eq('id', id).eq('seller_id', user.id).select().single();
      if (error) throw error;
      return data;
    },
    deleteEarnService: async id => {
      const user = await requireUser();
      const { error } = await client.from('earn_services').delete().eq('id', id).eq('seller_id', user.id);
      if (error) throw error;
    },

    createReview: async values => {
      const user = await requireUser();
      const { data, error } = await client.from('reviews').insert({
        author_id: user.id,
        external_id: values.external_id || null,
        title: String(values.title || '').trim().slice(0, 160),
        media_type: values.media_type || 'Other',
        rating: Number(values.rating),
        content: String(values.content || '').trim().slice(0, 3000),
        contains_spoilers: Boolean(values.contains_spoilers),
      }).select().single();
      if (error) throw error;
      return data;
    },
    getReviews: async title => {
      let query = client.from('reviews').select('*, profiles!reviews_author_id_fkey(display_name, username)').order('created_at', { ascending: false }).limit(50);
      if (title) query = query.ilike('title', '%' + title + '%');
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },

    createServiceRequest: async (serviceId, requestMessage) => {
      await requireUser();
      const clean = String(requestMessage || '').trim();
      if (clean.length < 5 || clean.length > 1500) throw new Error('Write between 5 and 1500 characters.');
      const { data, error } = await client.rpc('create_service_request', {
        service_uuid: serviceId,
        request_text: clean,
      });
      if (error) throw error;
      return data;
    },
    getMyServiceRequests: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('service_requests')
        .select('id,service_id,buyer_id,seller_id,conversation_id,request_message,status,created_at,updated_at,service:earn_services(title,category),buyer:profiles!service_requests_buyer_id_fkey(display_name,username),seller:profiles!service_requests_seller_id_fkey(display_name,username)')
        .or('buyer_id.eq.' + user.id + ',seller_id.eq.' + user.id)
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    },
    respondServiceRequest: async (requestId, nextStatus) => {
      await requireUser();
      const { data, error } = await client.rpc('respond_service_request', {
        request_uuid: requestId,
        next_status: nextStatus,
      });
      if (error) throw error;
      return data;
    },

    getMyServiceOrders: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('service_orders')
        .select('id,service_request_id,service_id,buyer_id,seller_id,conversation_id,listing_price,currency,status,accepted_at,started_at,delivered_at,completed_at,cancelled_at,created_at,updated_at,service:earn_services(title,category),buyer:profiles!service_orders_buyer_id_fkey(display_name,username),seller:profiles!service_orders_seller_id_fkey(display_name,username),events:service_order_events(id,actor_id,event_type,note,created_at,actor:profiles!service_order_events_actor_id_fkey(display_name,username))')
        .or('buyer_id.eq.' + user.id + ',seller_id.eq.' + user.id)
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    },
    transitionServiceOrder: async (orderId, nextStatus, note = '') => {
      await requireUser();
      const clean = String(note || '').trim().slice(0, 1000);
      const { data, error } = await client.rpc('transition_service_order', {
        order_uuid: orderId,
        next_status: nextStatus,
        event_note: clean,
      });
      if (error) throw error;
      return data;
    },
    getMyServiceTestPayments: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('service_test_payments')
        .select('id,order_id,buyer_id,seller_id,amount,currency,status,mode,created_at')
        .or('buyer_id.eq.' + user.id + ',seller_id.eq.' + user.id)
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    },
    simulateServiceTestPayment: async orderId => {
      await requireUser();
      const { data, error } = await client.rpc('simulate_service_test_payment', {
        order_uuid: orderId,
      });
      if (error) throw error;
      return data;
    },

    startConversation: async otherUserId => {
      const user = await requireUser();
      if (!otherUserId || otherUserId === user.id) throw new Error('Choose another member.');
      const { data: conversationId, error } = await client.rpc('start_conversation', {
        other_user: otherUserId,
      });
      if (error) throw error;
      const { data, error: readError } = await client.from('conversations')
        .select('*').eq('id', conversationId).single();
      if (readError) throw readError;
      return data;
    },
    getConversations: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('conversation_members')
        .select('conversation_id, conversations(id, created_at, updated_at)')
        .eq('user_id', user.id);
      if (error) throw error;
      return data;
    },
    getMessages: async conversationId => {
      const { data, error } = await client.from('messages').select('*')
        .eq('conversation_id', conversationId).order('created_at').limit(100);
      if (error) throw error;
      return data;
    },
    sendMessage: async (conversationId, body) => {
      const user = await requireUser();
      const { data, error } = await client.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        body: String(body || '').trim().slice(0, 4000),
      }).select().single();
      if (error) throw error;
      await client.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId);
      window.TPAnalytics?.trackAction?.('message_sent');
      return data;
    },
    markMessageRead: async messageId => {
      const { data, error } = await client.rpc('mark_message_read', { message_uuid: messageId });
      if (error) throw error;
      return data;
    },
    joinConversationRealtime: async (conversationId, handlers = {}) => {
      const user = await requireUser();
      const channel = client.channel('conversation:' + conversationId, {
        config: { private: true, presence: { key: user.id } },
      });
      if (handlers.onPresence) {
        channel.on('presence', { event: 'sync' }, () => {
          handlers.onPresence(channel.presenceState());
        });
      }
      if (handlers.onTyping) {
        channel.on('broadcast', { event: 'typing' }, payload => {
          if (payload.payload?.user_id !== user.id) handlers.onTyping(payload.payload);
        });
      }
      if (handlers.onMessage) {
        channel.on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: 'conversation_id=eq.' + conversationId,
        }, payload => handlers.onMessage(payload.new));
      }
      const status = await new Promise(resolve => {
        channel.subscribe(async state => {
          if (state === 'SUBSCRIBED') {
            await channel.track({ user_id: user.id, online_at: new Date().toISOString() });
            resolve(state);
          } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
            resolve(state);
          }
        });
      });
      return { channel, status };
    },
    sendTyping: async (channel, isTyping) => {
      const user = await requireUser();
      return channel.send({
        type: 'broadcast',
        event: 'typing',
        payload: { user_id: user.id, typing: Boolean(isTyping) },
      });
    },
    leaveRealtime: channel => client.removeChannel(channel),
    subscribeToFeed: callback =>
      client.channel('trendpulse-public-feed')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, callback)
        .subscribe(),
    subscribeToConversation: (conversationId, callback) =>
      client.channel('trendpulse-conversation-' + conversationId)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: 'conversation_id=eq.' + conversationId,
        }, callback)
        .subscribe(),
    removeChannel: channel => client.removeChannel(channel),

    uploadMedia: async file => {
      const user = await requireUser();
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
      if (!allowed.includes(file.type)) throw new Error('This file type is not supported.');
      if (file.size > 50 * 1024 * 1024) throw new Error('Choose a file smaller than 50 MB.');
      const extension = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
      const path = user.id + '/' + crypto.randomUUID() + '.' + extension;
      const { error } = await client.storage.from('trendpulse-media').upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      const { data } = client.storage.from('trendpulse-media').getPublicUrl(path);
      return data.publicUrl;
    },

    uploadShortMedia: async file => {
      const user = await requireUser();
      const extension = String(file.name || '').split('.').pop().toLowerCase();
      const mimeByExtension = { mp4: 'video/mp4', webm: 'video/webm' };
      const inferredMime = mimeByExtension[extension];
      const contentType = ['video/mp4', 'video/webm'].includes(file.type)
        ? file.type
        : (!file.type || file.type === 'application/octet-stream' ? inferredMime : null);
      if (!contentType || (inferredMime && inferredMime !== contentType)) {
        throw new Error('Choose an MP4 or WebM video from your Gallery or Files.');
      }
      if (file.size > 50 * 1024 * 1024) throw new Error('This video is over the 50 MB upload limit.');
      if (!file.size) throw new Error('The selected video is empty or could not be read. Choose it again.');
      const safeExtension = contentType === 'video/webm' ? 'webm' : 'mp4';
      const path = user.id + '/' + crypto.randomUUID() + '.' + safeExtension;
      const { error } = await client.storage.from('trendpulse-short-media').upload(path, file, {
        contentType, upsert: false,
      });
      if (error) {
        if (error.message?.toLowerCase().includes('row-level security')) {
          throw new Error('Upload permission was blocked. Please sign in again and retry.');
        }
        if (error.message?.toLowerCase().includes('size')) {
          throw new Error('The video is too large for the Shorts upload limit (50 MB).');
        }
        throw new Error(error.message || 'Video upload failed. Please try again.');
      }
      return path;
    },

    searchProfiles: async query => { const q=String(query||'').trim().replace(/[,%]/g,''); if(q.length<2)return []; const {data,error}=await client.from('profiles').select('id,username,display_name,bio,avatar_url').or('username.ilike.%'+q+'%,display_name.ilike.%'+q+'%').limit(12); if(error)throw error; return data||[]; },
    isFollowing: async followedId => { const user=await currentUser(); if(!user)return false; const {data,error}=await client.from('follows').select('followed_id').eq('follower_id',user.id).eq('followed_id',followedId).maybeSingle(); if(error)throw error; return !!data; },
    toggleShortWatchlist: async shortId => { const user=await requireUser(); const {data,error:readError}=await client.from('short_watchlist').select('short_id').eq('user_id',user.id).eq('short_id',shortId).maybeSingle(); if(readError)throw readError; if(data){const {error}=await client.from('short_watchlist').delete().eq('user_id',user.id).eq('short_id',shortId);if(error)throw error;return false;} const {error}=await client.from('short_watchlist').insert({user_id:user.id,short_id:shortId});if(error)throw error;return true; },
    getShortWatchlist: async () => { const user=await requireUser(); const {data,error}=await client.from('short_watchlist').select('short_id,created_at,shorts(id,title,caption,category,thumbnail_url,author_id)').eq('user_id',user.id).order('created_at',{ascending:false});if(error)throw error;return data||[]; },
    getSavedShortVideos: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('short_watchlist')
        .select('short_id,created_at,shorts(*,profiles!shorts_author_id_fkey(display_name,username,avatar_url))')
        .eq('user_id', user.id).order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data || []).map(row => row.shorts).filter(Boolean);
      const videos = await Promise.all(rows.map(async short => {
        let playbackUrl = short.video_url || '';
        if (short.video_path) {
          const { data: signed, error: signedError } = await client.storage
            .from('trendpulse-short-media').createSignedUrl(short.video_path, 3600);
          if (signedError || !signed?.signedUrl) return null;
          playbackUrl = signed.signedUrl;
        }
        if (!playbackUrl) return null;
        return { ...short, video_url: playbackUrl };
      }));
      return videos.filter(Boolean);
    },
    getShortComments: async shortId => {
      const { data, error } = await client.from('short_comments')
        .select('*, profiles!short_comments_author_id_fkey(display_name, username, avatar_url)')
        .eq('short_id', shortId).order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
    addShortComment: async (shortId, content) => {
      const user = await requireUser();
      const body = String(content || '').trim().slice(0, 1000);
      if (!body) throw new Error('Write a comment first.');
      const { data, error } = await client.from('short_comments')
        .insert({ short_id: shortId, author_id: user.id, content: body }).select().single();
      if (error) throw error;
      window.TPAnalytics?.trackAction?.('short_comment');
      return data;
    },
    toggleShortLike: async shortId => {
      const user = await requireUser();
      const { data: existing, error: readError } = await client.from('short_likes')
        .select('short_id').eq('short_id', shortId).eq('user_id', user.id).maybeSingle();
      if (readError) throw readError;
      if (existing) {
        const { error } = await client.from('short_likes').delete()
          .eq('short_id', shortId).eq('user_id', user.id);
        if (error) throw error;
        return false;
      }
      const { error } = await client.from('short_likes').insert({ short_id: shortId, user_id: user.id });
      if (error) throw error;
      window.TPAnalytics?.trackAction?.('short_like');
      return true;
    },
    updateShortSettings: async (shortId, visibility, allowComments, allowDownload) => {
      const user = await requireUser();
      const { data, error } = await client.from('shorts').update({
        visibility, allow_comments: !!allowComments, allow_download: !!allowDownload
      }).eq('id', shortId).eq('author_id', user.id).select().single();
      if (error) throw error;
      return data;
    },

    deleteShort: async shortId => {
      const user = await requireUser();
      const { data: removed, error } = await client.from('shorts')
        .delete().eq('id', shortId).eq('author_id', user.id)
        .select('id,video_path').single();
      if (error) throw error;
      if (!removed) throw new Error('This Short could not be found or you do not own it.');
      let storageWarning = '';
      if (removed.video_path) {
        const { error: storageError } = await client.storage
          .from('trendpulse-short-media').remove([removed.video_path]);
        if (storageError) storageWarning = ' The post was deleted, but its video file could not be cleaned up automatically.';
      }
      return { deleted: true, storageWarning };
    },
    getShorts: async (userOverride) => {
      let user = userOverride;
      if (typeof userOverride === 'undefined') {
        try { user = await currentUser(); }
        catch (authError) {
          console.warn('Shorts account state unavailable; loading public videos without personal state:', authError);
          user = null;
        }
      }
      const { data, error } = await client.from('shorts')
        .select('*, profiles!shorts_author_id_fkey(display_name, username, bio, avatar_url), short_likes(count)')
        .order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      const rows = data || [];
      const shortIds = rows.map(x => x.id);
      const authorIds = [...new Set(rows.map(x => x.author_id).filter(Boolean))];
      let liked = new Set(), saved = new Set(), following = new Set();
      if (user && shortIds.length) {
        try {
          const { data: mine, error: likeError } = await client.from('short_likes')
            .select('short_id').eq('user_id', user.id).in('short_id', shortIds);
          if (likeError) throw likeError;
          liked = new Set((mine || []).map(x => x.short_id));
        } catch (likeError) {
          console.warn('Personal Short likes could not be loaded:', likeError);
        }
        try {
          const { data: mineSaved, error: savedError } = await client.from('short_watchlist')
            .select('short_id').eq('user_id', user.id).in('short_id', shortIds);
          if (savedError) throw savedError;
          saved = new Set((mineSaved || []).map(x => x.short_id));
        } catch (savedError) {
          console.warn('Saved Shorts state could not be loaded:', savedError);
        }
        if (authorIds.length) {
          try {
            const { data: followedRows, error: followError } = await client.from('follows')
              .select('followed_id').eq('follower_id', user.id).in('followed_id', authorIds);
            if (followError) throw followError;
            following = new Set((followedRows || []).map(x => x.followed_id));
          } catch (followError) {
            console.warn('Shorts following state could not be loaded:', followError);
          }
        }
      }
      const playable = await Promise.all(rows.map(async x => {
        let playbackUrl = x.video_url || '';
        let downloadUrl = '';
        if (x.video_path) {
          const storage = client.storage.from('trendpulse-short-media');
          const { data: signed, error: signedError } = await storage.createSignedUrl(x.video_path, 3600);
          if (signedError || !signed?.signedUrl) {
            console.warn('Skipping a Short whose media is not currently available:', x.id, signedError?.message);
            return null;
          }
          playbackUrl = signed.signedUrl;
          const extension = String(x.video_path).split('.').pop().toLowerCase() === 'webm' ? 'webm' : 'mp4';
          const filename = String(x.title || 'trendpulse-short').replace(/[^a-z0-9_-]/gi, '_').slice(0, 80) + '.' + extension;
          const { data: downloadable, error: downloadError } = await storage.createSignedUrl(x.video_path, 3600, { download: filename });
          if (!downloadError && downloadable?.signedUrl) downloadUrl = downloadable.signedUrl;
        }
        if (!playbackUrl) {
          console.warn('Skipping a Short without a playable media URL:', x.id);
          return null;
        }
        return {
          ...x,
          video_url: playbackUrl,
          download_url: downloadUrl,
          like_count: x.short_likes?.[0]?.count || 0,
          liked_by_me: liked.has(x.id),
          saved_by_me: saved.has(x.id),
          following_by_me: following.has(x.author_id)
        };
      }));
      return playable.filter(Boolean);
    },
    createShort: async values => {
      const user = await requireUser();
      const payload = {
        author_id: user.id,
        title: String(values.title || '').trim().slice(0, 100),
        caption: String(values.caption || '').trim().slice(0, 280),
        category: values.category || 'General',
        video_url: values.video_path ? '' : values.video_url,
        video_path: values.video_path || null,
        visibility: ['public', 'followers', 'private'].includes(values.visibility) ? values.visibility : 'public',
        allow_comments: values.allow_comments !== false,
        allow_download: values.allow_download !== false,
        thumbnail_url: values.thumbnail_url || null,
      };
      const { data, error } = await client.from('shorts').insert(payload).select().single();
      if (error) {
        if (values.video_path) await client.storage.from('trendpulse-short-media').remove([values.video_path]);
        if (error.code === '23505') throw new Error('That Short could not be saved because of a duplicate record.');
        throw error;
      }
      window.TPAnalytics?.capture?.('short_uploaded',{short_id:data.id,category:payload.category,visibility:payload.visibility,has_video:!!payload.video_path});
      let creatorPoints = null;
      if (payload.visibility === 'public' && payload.video_path) {
        const reward = await client.rpc('award_short_upload_points', { p_short_id: data.id });
        if (reward.error) {
          console.warn('Short published, but creator points could not be confirmed:', reward.error);
        } else {
          creatorPoints = Array.isArray(reward.data) ? reward.data[0] : reward.data;
        }
      }
      if(creatorPoints)window.TPAnalytics?.capture?.('creator_points_awarded',{short_id:data.id});
      return { ...data, creator_points: creatorPoints };
    },
    getClubs: async () => {
      const { data, error } = await client.from('fan_clubs').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
    joinClub: async clubId => {
      const user = await requireUser();
      const { error } = await client.from('fan_club_members').insert({ club_id: clubId, user_id: user.id });
      if (error && error.code !== '23505') throw error;
    },
    castBattleVote: async (battleId, choice) => {
      const user = await requireUser();
      const { error } = await client.from('battle_votes').insert({ battle_id: battleId, user_id: user.id, choice });
      if (error) throw error;
      window.TPAnalytics?.trackAction?.('battle_vote');
    },
    reportContent: async values => {
      const user = await requireUser();
      const { error } = await client.from('reports').insert({
        reporter_id: user.id,
        target_type: values.target_type,
        target_id: values.target_id,
        reason: String(values.reason || '').trim().slice(0, 1000),
      });
      if (error) throw error;
    },
    searchMembers: async term => {
      const q = String(term || '').trim();
      if (q.length < 2) return [];
      const user = await requireUser();
      const { data, error } = await client.from('profiles')
        .select('id, username, display_name, bio, avatar_url')
        .or('username.ilike.%' + q + '%,display_name.ilike.%' + q + '%')
        .neq('id', user.id)
        .limit(20);
      if (error) throw error;
      return data;
    },
    followUser: async followedId => {
      const user = await requireUser();
      const { error } = await client.from('follows').insert({ follower_id: user.id, followed_id: followedId });
      if (error && error.code !== '23505') throw error;
      if(!error)window.TPAnalytics?.capture?.('creator_followed',{creator_id:followedId});
    },
    unfollowUser: async followedId => {
      const user = await requireUser();
      const { error } = await client.from('follows').delete().eq('follower_id', user.id).eq('followed_id', followedId);
      if (error) throw error;
    },
    createClub: async values => {
      const user = await requireUser();
      const name = String(values.name || '').trim().slice(0, 70);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + user.id.slice(0, 6);
      const { data, error } = await client.from('fan_clubs').insert({
        created_by: user.id,
        name,
        slug,
        description: String(values.description || '').trim().slice(0, 500),
        category: values.category || 'General',
      }).select().single();
      if (error) throw error;
      const { error: memberError } = await client.from('fan_club_members').insert({
        club_id: data.id, user_id: user.id, role: 'owner',
      });
      if (memberError) throw memberError;
      return data;
    },
    getBattles: async () => {
      const { data, error } = await client.from('battles').select('*').order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
    createBattle: async values => {
      const user = await requireUser();
      const { data, error } = await client.from('battles').insert({
        created_by: user.id,
        title: String(values.title || '').trim().slice(0, 100),
        left_title: String(values.left_title || '').trim().slice(0, 100),
        right_title: String(values.right_title || '').trim().slice(0, 100),
        category: values.category || 'General',
      }).select().single();
      if (error) throw error;
      return data;
    },
    getStories: async () => {
      const { data, error } = await client.from('stories')
        .select('*, profiles!stories_author_id_fkey(display_name, username)')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
    createStory: async values => {
      const user = await requireUser();
      const { data, error } = await client.from('stories').insert({
        author_id: user.id,
        media_url: values.media_url,
        caption: String(values.caption || '').trim().slice(0, 240),
      }).select().single();
      if (error) throw error;
      return data;
    },
    getNotifications: async () => {
      const user = await requireUser();
      const { data, error } = await client.from('notifications').select('*')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
    markNotificationRead: async id => {
      const user = await requireUser();
      const { error } = await client.from('notifications').update({ is_read: true })
        .eq('id', id).eq('user_id', user.id);
      if (error) throw error;
    },
    blockUser: async blockedId => {
      const user = await requireUser();
      const { error } = await client.from('blocks').insert({ blocker_id: user.id, blocked_id: blockedId });
      if (error && error.code !== '23505') throw error;
    },
    unblockUser: async blockedId => {
      const user = await requireUser();
      const { error } = await client.from('blocks').delete().eq('blocker_id', user.id).eq('blocked_id', blockedId);
      if (error) throw error;
    },
  };
})();
