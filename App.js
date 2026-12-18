import React, { useState, useMemo, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  FlatList,
  ScrollView,
  Image,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

let VideoView = null;
let useVideoPlayer = null;
try {
  const expoVideo = require('expo-video');
  VideoView = expoVideo.VideoView;
  useVideoPlayer = expoVideo.useVideoPlayer;
} catch {
  // Fallback when expo-video isn't bundled in a preview environment
}

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://iauykzqxpdddqkgjbwjw.supabase.co';
const PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhdXlrenF4cGRkZHFrZ2pid2p3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MjA4NzYsImV4cCI6MjExMjk5Njg3Nn0.Z1bdIl88mvQoc-qGeJMsJhjgf0jh66al8bCCfUY4C7U';

const STORY_USERS = [
  { id: 'me', name: 'Add Story', isAdd: true },
  { id: 'q', name: 'Queen_254' },
  { id: 'k', name: 'KenyaBoy' },
  { id: 'd', name: 'Dreamer' },
  { id: 's', name: 'StarGirl' },
];

const DEMO_CHATS = [
  {
    id: 'c1',
    name: 'Queen_254',
    lastMsg: 'See you later! 💜',
    time: '1m',
    unread: 2,
    messages: [
      { id: 'm1', fromMe: false, text: 'Hey! How are you? 😊', time: '9:20 PM' },
      { id: 'm2', fromMe: true, text: "I'm good. You?", time: '9:22 PM' },
      { id: 'm3', fromMe: false, text: 'See you later! 💜', time: '9:25 PM' },
    ],
  },
  {
    id: 'c2',
    name: 'KenyaBoy',
    lastMsg: 'Sounds good 👍',
    time: '5m',
    unread: 1,
    messages: [
      { id: 'm4', fromMe: false, text: "Let's make it happen 🔥", time: '8:10 PM' },
      { id: 'm5', fromMe: true, text: 'Sounds good 👍', time: '8:12 PM' },
    ],
  },
  {
    id: 'c3',
    name: 'TeamBuzz',
    lastMsg: "Let's grow together 🚀",
    time: '2h',
    unread: 0,
    messages: [
      { id: 'm6', fromMe: false, text: "Let's grow together 🚀", time: '6:00 PM' },
    ],
  },
];

function encodeStoragePath(path) {
  return String(path)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function formatAuthor(authorId, currentUserId, currentDisplayName) {
  if (!authorId) return 'unknown';
  const shortId = String(authorId).slice(0, 6);
  if (currentUserId && authorId === currentUserId) {
    const cleanName = String(currentDisplayName || '').trim();
    return cleanName ? `you · ${cleanName}` : `you · ${shortId}`;
  }
  return `user_${shortId}`;
}

function formatTimeAgo(isoString) {
  if (!isoString) return '';
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoString).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function decodeBase64ToBytes(base64) {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = String(base64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = chars.indexOf(clean[i + 2]);
    const c4 = chars.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) break;
    out.push((c1 << 2) | (c2 >> 4));
    if (clean[i + 2] !== '=' && c3 >= 0) {
      out.push(((c2 & 15) << 4) | (c3 >> 2));
    }
    if (clean[i + 3] !== '=' && c4 >= 0) {
      out.push(((c3 & 3) << 6) | c4);
    }
  }
  return new Uint8Array(out);
}

async function sendEmailOtp(targetEmail, shouldCreateUser = true) {
  const cleanEmail = targetEmail.trim();
  if (!cleanEmail) throw new Error('Enter an email first.');

  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: PUBLISHABLE_KEY,
    },
    body: JSON.stringify({
      email: cleanEmail,
      create_user: shouldCreateUser,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      json.msg || json.error_description || json.message || `HTTP ${res.status}`
    );
  }
  return json;
}

async function verifyEmailOtp(targetEmail, code, type = 'email') {
  const cleanEmail = targetEmail.trim();
  const cleanCode = code.trim();
  if (!cleanEmail || !cleanCode) {
    throw new Error('Enter both your email and verification code.');
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: PUBLISHABLE_KEY,
    },
    body: JSON.stringify({
      email: cleanEmail,
      token: cleanCode,
      type,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      json.msg || json.error_description || json.message || `HTTP ${res.status}`
    );
  }
  return json;
}

function PostVideoPlayer({ uri }) {
  if (!VideoView || !useVideoPlayer) {
    return (
      <View style={styles.videoFallback}>
        <Text style={styles.videoFallbackText}>Video URL: {uri}</Text>
      </View>
    );
  }

  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });

  return (
    <VideoView
      player={player}
      style={styles.postVideo}
      allowsFullscreen
      allowsPictureInPicture
    />
  );
}

export default function App() {
  const [authMode, setAuthMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(true);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState('home');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [activeChatId, setActiveChatId] = useState(null);
  const [chatDraft, setChatDraft] = useState('');
  const [chats, setChats] = useState(DEMO_CHATS);

  const [posts, setPosts] = useState([]);
  const [feedFilter, setFeedFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [likedIds, setLikedIds] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState(null);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentBusyKey, setCommentBusyKey] = useState(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentBody, setEditCommentBody] = useState('');
  const [brokenImages, setBrokenImages] = useState({});

  const [status, setStatus] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [pickedMedia, setPickedMedia] = useState(null);
  const [posting, setPosting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editCaption, setEditCaption] = useState('');
  const [editMediaUrl, setEditMediaUrl] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const session = data?.session;
        if (active && session?.access_token) {
          await completeSession(session.access_token, session.user);
        }
      } catch {
        // Ignore initial session check errors
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const photoPosts = useMemo(
    () => posts.filter((p) => Boolean(p.media_url || p.media_kind === 'image')),
    [posts]
  );

  const myPosts = useMemo(
    () => (userId ? posts.filter((p) => p.author_id === userId) : []),
    [posts, userId]
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (feedFilter === 'photos' && !(p.media_url || p.media_kind === 'image')) {
        return false;
      }
      if (feedFilter === 'mine' && (!userId || p.author_id !== userId)) {
        return false;
      }
      if (!q) return true;
      const authorLabel = formatAuthor(p.author_id, userId, displayName).toLowerCase();
      const cap = String(p.caption || '').toLowerCase();
      return cap.includes(q) || authorLabel.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'likes') {
        const diff = (b.likes_count || 0) - (a.likes_count || 0);
        if (diff !== 0) return diff;
      }
      return (
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
    });
  }, [posts, feedFilter, sortBy, searchQuery, userId, displayName]);

  async function completeSession(accessToken, userObj, message) {
    const uid = userObj?.id || null;
    const savedName = userObj?.user_metadata?.display_name || '';
    setToken(accessToken);
    setUserId(uid);
    setDisplayName(savedName);
    setOtpCode('');
    setOtpSent(false);
    if (message) setStatus(message);
    await loadPosts(accessToken, uid);
  }

  async function signIn() {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      setStatus('Signing in...');
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json.error_description || json.msg || json.message || `HTTP ${res.status}`
        );
      }
      await completeSession(json.access_token, json.user);
    } catch (e) {
      setStatus(e.message || 'Sign-in failed');
    } finally {
      setAuthBusy(false);
    }
  }

  async function signUp() {
    if (authBusy) return;
    if (!acceptedPrivacy) {
      setStatus('Please accept the Privacy Policy to create an account.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      setStatus('Enter a valid email and a password (6+ chars).');
      return;
    }

    setAuthBusy(true);
    try {
      setStatus('Creating account...');
      const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json.error_description || json.msg || json.message || `HTTP ${res.status}`
        );
      }

      const accessToken = json.access_token || json.session?.access_token || null;
      const userObj = json.user || json.session?.user || null;

      if (accessToken) {
        await completeSession(accessToken, userObj);
      } else {
        setOtpSent(true);
        setStatus('Account created. Enter the verification code sent to your email.');
      }
    } catch (e) {
      setStatus(e.message || 'Sign-up failed');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSendOtp() {
    if (authBusy) return;
    if (authMode === 'signup' && !acceptedPrivacy) {
      setStatus('Please accept the Privacy Policy first.');
      return;
    }
    setAuthBusy(true);
    try {
      setStatus('Sending verification code...');
      await sendEmailOtp(email, authMode === 'signup');
      setOtpSent(true);
      setStatus('Verification code sent. Check your inbox.');
    } catch (e) {
      setStatus(e.message || 'Failed to send code.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleVerifyOtp() {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      setStatus('Verifying code...');
      const primaryType = authMode === 'signup' ? 'signup' : 'email';
      let json;
      try {
        json = await verifyEmailOtp(email, otpCode, primaryType);
      } catch (err) {
        if (primaryType !== 'email') {
          json = await verifyEmailOtp(email, otpCode, 'email');
        } else {
          throw err;
        }
      }
      const accessToken = json.access_token || json.session?.access_token || null;
      const userObj = json.user || json.session?.user || null;
      if (!accessToken) {
        throw new Error('Verified, but no session token was returned.');
      }
      await completeSession(accessToken, userObj, 'Email verified.');
    } catch (e) {
      setStatus(e.message || 'Verification failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out network errors
    }
    setToken(null);
    setUserId(null);
    setDisplayName('');
    setOtpCode('');
    setOtpSent(false);
    setProfileModalOpen(false);
    setCreateModalOpen(false);
    setActiveTab('home');
    setActiveChatId(null);
    setPosts([]);
    setFeedFilter('all');
    setSortBy('newest');
    setSearchQuery('');
    setLikedIds([]);
    setSavedIds([]);
    setCommentsByPost({});
    setOpenCommentsPostId(null);
    setCommentDrafts({});
    setEditingCommentId(null);
    setEditCommentBody('');
    setBrokenImages({});
    setCaption('');
    setMediaUrl('');
    setPickedMedia(null);
    setEditingId(null);
    setEditCaption('');
    setEditMediaUrl('');
    setStatus('Signed out.');
  }

  function openProfileModal() {
    setProfileDraft(displayName);
    setProfileModalOpen(true);
  }

  async function saveProfile() {
    if (!token || savingProfile) return;
    const trimmedName = profileDraft.trim().slice(0, 32);
    setSavingProfile(true);
    try {
      setStatus('Saving profile...');
      const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          apikey: PUBLISHABLE_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ data: { display_name: trimmedName } }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.msg || json.message || 'Failed to update profile');
      }
      const nextName =
        json.user_metadata?.display_name ?? json.data?.display_name ?? trimmedName;
      setDisplayName(nextName);
      setProfileModalOpen(false);
      setStatus(nextName ? `Display name set to ${nextName}.` : 'Display name cleared.');
    } catch (e) {
      setStatus(e.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  }

  async function ensureUserId(accessToken = token) {
    if (userId) return userId;
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const userJson = await userRes.json();
    if (!userRes.ok || !userJson.id) {
      throw new Error(userJson.msg || 'Could not resolve signed-in user');
    }
    setUserId(userJson.id);
    if (userJson.user_metadata?.display_name) {
      setDisplayName(userJson.user_metadata.display_name);
    }
    return userJson.id;
  }

  async function loadPosts(accessToken = token, uid = userId, isRefresh = false) {
    if (!accessToken) return;
    if (isRefresh) setRefreshing(true);
    setBrokenImages({});
    try {
      const postsReq = fetch(
        `${SUPABASE_URL}/rest/v1/posts?select=id,author_id,caption,media_kind,media_url,likes_count,created_at&order=created_at.desc`,
        {
          headers: {
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const likesReq = uid
        ? fetch(
            `${SUPABASE_URL}/rest/v1/post_likes?select=post_id&user_id=eq.${encodeURIComponent(uid)}`,
            {
              headers: {
                apikey: PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`,
              },
            }
          )
        : Promise.resolve(null);

      const commentsReq = fetch(
        `${SUPABASE_URL}/rest/v1/post_comments?select=id,post_id,author_id,body,created_at&order=created_at.asc`,
        {
          headers: {
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const [postsRes, likesRes, commentsRes] = await Promise.all([
        postsReq,
        likesReq,
        commentsReq,
      ]);

      const rows = await postsRes.json();
      if (!postsRes.ok) {
        throw new Error(rows.message || 'Failed to load posts');
      }

      let myLikes = [];
      if (likesRes && likesRes.ok) {
        const likeRows = await likesRes.json();
        myLikes = likeRows.map((r) => r.post_id);
      }

      const groupedComments = {};
      if (commentsRes && commentsRes.ok) {
        const commentRows = await commentsRes.json();
        for (const c of commentRows) {
          if (!groupedComments[c.post_id]) groupedComments[c.post_id] = [];
          groupedComments[c.post_id].push(c);
        }
      }

      setPosts(rows);
      setLikedIds(myLikes);
      setCommentsByPost(groupedComments);
      setStatus(`Loaded ${rows.length} post(s).`);
    } catch (e) {
      setStatus(e.message || 'Failed to load posts');
    } finally {
      if (isRefresh) setRefreshing(false);
    }
  }

  async function pickMediaFromDevice(kind = 'image') {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setStatus('Media library permission denied.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: kind === 'video' ? ['videos'] : ['images'],
        allowsEditing: kind === 'image',
        quality: 0.8,
        base64: kind === 'image',
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setPickedMedia({
        uri: asset.uri,
        base64: asset.base64 || null,
        mimeType:
          asset.mimeType || (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
        kind,
      });
      setMediaUrl('');
      setStatus(
        kind === 'video'
          ? 'Video selected from device.'
          : 'Photo selected from device.'
      );
    } catch {
      setStatus(
        'Device picker unavailable here—paste an https:// image or video URL.'
      );
    }
  }

  async function resolveMediaForPost(uid) {
    const manualUrl = mediaUrl.trim();

    if (pickedMedia?.kind === 'image' && pickedMedia.base64 && token) {
      const ext = pickedMedia.mimeType.includes('png') ? 'png' : 'jpg';
      const filePath = `${uid}/${Date.now()}.${ext}`;
      const bytes = decodeBase64ToBytes(pickedMedia.base64);

      const res = await fetch(
        `${SUPABASE_URL}/storage/v1/object/post-media/${encodeStoragePath(filePath)}`,
        {
          method: 'POST',
          headers: {
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
            'Content-Type': pickedMedia.mimeType,
            'x-upsert': 'true',
          },
          body: bytes,
        }
      );
      if (!res.ok) {
        throw new Error((await res.text()) || 'Image upload failed');
      }

      return {
        media_kind: 'image',
        media_url: `${SUPABASE_URL}/storage/v1/object/public/post-media/${encodeStoragePath(filePath)}`,
      };
    }

    if (manualUrl) {
      const isVideo = /\.(mp4|mov|webm|m3u8)(\?.*)?$/i.test(manualUrl);
      return {
        media_kind: isVideo ? 'video' : 'image',
        media_url: manualUrl,
      };
    }

    if (pickedMedia?.kind === 'video' && pickedMedia.uri) {
      return {
        media_kind: 'video',
        media_url: pickedMedia.uri,
      };
    }

    return { media_kind: 'text', media_url: null };
  }

  async function createPost() {
    const trimmed = caption.trim();
    if (!trimmed || !token || posting) return;

    setPosting(true);
    try {
      setStatus('Publishing post...');
      const uid = await ensureUserId(token);
      const media = await resolveMediaForPost(uid);

      const res = await fetch(`${SUPABASE_URL}/rest/v1/posts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: PUBLISHABLE_KEY,
          Authorization: `Bearer ${token}`,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          author_id: uid,
          caption: trimmed,
          media_kind: media.media_kind,
          media_url: media.media_url,
          likes_count: 0,
        }),
      });

      const created = await res.json();
      if (!res.ok) {
        throw new Error(created.message || 'Failed to publish post');
      }

      const row = Array.isArray(created) ? created[0] : created;
      if (row) {
        setPosts((prev) => [row, ...prev]);
      }
      setCaption('');
      setMediaUrl('');
      setPickedMedia(null);
      setCreateModalOpen(false);
      setActiveTab('home');
      setStatus('Post published.');
    } catch (e) {
      setStatus(e.message || 'Failed to publish post');
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(post) {
    if (!token || busyId) return;
    const uid = await ensureUserId(token);
    const alreadyLiked = likedIds.includes(post.id);
    setBusyId(`like-${post.id}`);

    try {
      if (alreadyLiked) {
        await fetch(
          `${SUPABASE_URL}/rest/v1/post_likes?post_id=eq.${encodeURIComponent(post.id)}&user_id=eq.${encodeURIComponent(uid)}`,
          {
            method: 'DELETE',
            headers: {
              apikey: PUBLISHABLE_KEY,
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const nextLikes = Math.max(0, (post.likes_count || 0) - 1);
        await fetch(
          `${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(post.id)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              apikey: PUBLISHABLE_KEY,
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ likes_count: nextLikes }),
          }
        );
        setLikedIds((prev) => prev.filter((id) => id !== post.id));
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, likes_count: nextLikes } : p))
        );
      } else {
        await fetch(`${SUPABASE_URL}/rest/v1/post_likes`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ post_id: post.id, user_id: uid }),
        });
        const nextLikes = (post.likes_count || 0) + 1;
        await fetch(
          `${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(post.id)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              apikey: PUBLISHABLE_KEY,
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ likes_count: nextLikes }),
          }
        );
        setLikedIds((prev) => [...prev, post.id]);
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, likes_count: nextLikes } : p))
        );
      }
    } catch (e) {
      setStatus(e.message || 'Could not update like');
    } finally {
      setBusyId(null);
    }
  }

  function toggleSaved(postId) {
    setSavedIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  }

  async function addComment(postId) {
    const body = String(commentDrafts[postId] || '').trim();
    if (!body || !token || commentBusyKey) return;
    setCommentBusyKey(`add-${postId}`);
    try {
      const uid = await ensureUserId(token);
      const res = await fetch(`${SUPABASE_URL}/rest/v1/post_comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: PUBLISHABLE_KEY,
          Authorization: `Bearer ${token}`,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ post_id: postId, author_id: uid, body }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to post comment');
      const created = Array.isArray(json) ? json[0] : json;
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), created],
      }));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    } catch (e) {
      setStatus(e.message || 'Comment failed');
    } finally {
      setCommentBusyKey(null);
    }
  }

  async function saveEditedComment(postId, commentId) {
    const body = editCommentBody.trim();
    if (!body || !token || commentBusyKey) return;
    setCommentBusyKey(`edit-${commentId}`);
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/post_comments?id=eq.${encodeURIComponent(commentId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ body }),
        }
      );
      if (!res.ok) throw new Error('Failed to update comment');
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).map((c) =>
          c.id === commentId ? { ...c, body } : c
        ),
      }));
      setEditingCommentId(null);
      setEditCommentBody('');
    } catch (e) {
      setStatus(e.message || 'Failed to update comment');
    } finally {
      setCommentBusyKey(null);
    }
  }

  async function deleteComment(postId, commentId) {
    if (!token || commentBusyKey) return;
    setCommentBusyKey(`del-${commentId}`);
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/post_comments?id=eq.${encodeURIComponent(commentId)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!res.ok) throw new Error('Failed to delete comment');
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
      }));
    } catch (e) {
      setStatus(e.message || 'Failed to delete comment');
    } finally {
      setCommentBusyKey(null);
    }
  }

  function startEditPost(post) {
    setEditingId(post.id);
    setEditCaption(post.caption || '');
    setEditMediaUrl(post.media_url || '');
  }

  async function saveEditPost(postId) {
    if (!token || busyId) return;
    setBusyId(`save-${postId}`);
    try {
      const trimmedUrl = editMediaUrl.trim() || null;
      const isVideo = trimmedUrl
        ? /\.(mp4|mov|webm|m3u8)(\?.*)?$/i.test(trimmedUrl)
        : false;
      const patch = {
        caption: editCaption.trim(),
        media_url: trimmedUrl,
        media_kind: trimmedUrl ? (isVideo ? 'video' : 'image') : 'text',
      };
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        }
      );
      if (!res.ok) throw new Error('Failed to save edit');
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, ...patch } : p))
      );
      setEditingId(null);
      setStatus('Post updated.');
    } catch (e) {
      setStatus(e.message || 'Failed to update post');
    } finally {
      setBusyId(null);
    }
  }

  async function deletePost(postId) {
    if (!token || busyId) return;
    setBusyId(`del-${postId}`);
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!res.ok) throw new Error('Failed to delete post');
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setStatus('Post deleted.');
    } catch (e) {
      setStatus(e.message || 'Failed to delete post');
    } finally {
      setBusyId(null);
    }
  }

  function sendDemoMessage() {
    const trimmed = chatDraft.trim();
    if (!trimmed || !activeChatId) return;
    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== activeChatId) return chat;
        return {
          ...chat,
          lastMsg: trimmed,
          time: 'now',
          unread: 0,
          messages: [
            ...chat.messages,
            {
              id: `m-${Date.now()}`,
              fromMe: true,
              text: trimmed,
              time: 'Now',
            },
          ],
        };
      })
    );
    setChatDraft('');
  }

  function renderPostCard({ item: post }) {
    const isLiked = likedIds.includes(post.id);
    const isSaved = savedIds.includes(post.id);
    const isMine = userId && post.author_id === userId;
    const isEditing = editingId === post.id;
    const postComments = commentsByPost[post.id] || [];
    const commentsOpen = openCommentsPostId === post.id;
    const showImage =
      post.media_url &&
      post.media_kind !== 'video' &&
      !brokenImages[post.id];
    const showVideo =
      post.media_url && post.media_kind === 'video';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.authorText}>
              {formatAuthor(post.author_id, userId, displayName)}
            </Text>
            <Text style={styles.timeText}>{formatTimeAgo(post.created_at)}</Text>
          </View>
          {isMine && !isEditing && (
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={styles.smallBtn}
                onPress={() => startEditPost(post)}
              >
                <Text style={styles.smallBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallBtn, styles.dangerBtn]}
                onPress={() => deletePost(post.id)}
              >
                <Text style={styles.dangerText}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {isEditing ? (
          <View style={styles.editBox}>
            <TextInput
              style={styles.input}
              value={editCaption}
              onChangeText={setEditCaption}
              placeholder="Caption"
              placeholderTextColor="#777"
              multiline
            />
            <TextInput
              style={styles.input}
              value={editMediaUrl}
              onChangeText={setEditMediaUrl}
              placeholder="Media URL (optional)"
              placeholderTextColor="#777"
            />
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => saveEditPost(post.id)}
              >
                <Text style={styles.primaryBtnText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setEditingId(null)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            {post.caption ? (
              <Text style={styles.captionText}>{post.caption}</Text>
            ) : null}
            {showImage && (
              <Image
                source={{ uri: post.media_url }}
                style={styles.postImage}
                onError={() =>
                  setBrokenImages((prev) => ({ ...prev, [post.id]: true }))
                }
              />
            )}
            {showVideo && <PostVideoPlayer uri={post.media_url} />}
          </>
        )}

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => toggleLike(post)}
          >
            <Text style={[styles.actionText, isLiked && styles.likedText]}>
              {isLiked ? '♥' : '♡'} {post.likes_count || 0}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() =>
              setOpenCommentsPostId(commentsOpen ? null : post.id)
            }
          >
            <Text style={styles.actionText}>💬 {postComments.length}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => toggleSaved(post.id)}
          >
            <Text style={styles.actionText}>{isSaved ? 'Saved' : 'Save'}</Text>
          </TouchableOpacity>
        </View>

        {commentsOpen && (
          <View style={styles.commentsBox}>
            {postComments.map((c) => {
              const mine = userId && c.author_id === userId;
              const editingThis = editingCommentId === c.id;
              return (
                <View key={c.id} style={styles.commentRow}>
                  {editingThis ? (
                    <View style={{ flex: 1 }}>
                      <TextInput
                        style={styles.input}
                        value={editCommentBody}
                        onChangeText={setEditCommentBody}
                      />
                      <View style={styles.rowGap}>
                        <TouchableOpacity
                          style={styles.smallBtn}
                          onPress={() => saveEditedComment(post.id, c.id)}
                        >
                          <Text style={styles.smallBtnText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallBtn}
                          onPress={() => setEditingCommentId(null)}
                        >
                          <Text style={styles.smallBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.commentAuthor}>
                          {formatAuthor(c.author_id, userId, displayName)}
                        </Text>
                        <Text style={styles.commentBody}>{c.body}</Text>
                      </View>
                      {mine && (
                        <View style={styles.rowGap}>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingCommentId(c.id);
                              setEditCommentBody(c.body);
                            }}
                          >
                            <Text style={styles.commentMetaBtn}>Edit</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => deleteComment(post.id, c.id)}
                          >
                            <Text style={[styles.commentMetaBtn, styles.dangerText]}>
                              Del
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </>
                  )}
                </View>
              );
            })}
            <View style={styles.rowGap}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={commentDrafts[post.id] || ''}
                onChangeText={(txt) =>
                  setCommentDrafts((prev) => ({ ...prev, [post.id]: txt }))
                }
                placeholder="Write a comment..."
                placeholderTextColor="#777"
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => addComment(post.id)}
              >
                <Text style={styles.primaryBtnText}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  }

  if (!token) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.authWrap}>
          <Text style={styles.brand}>BuzzHub</Text>
          <Text style={styles.subtitle}>
            {authMode === 'signin' ? 'Sign in to continue' : 'Create your account'}
          </Text>

          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, authMode === 'signin' && styles.modeBtnActive]}
              onPress={() => {
                setAuthMode('signin');
                setOtpSent(false);
              }}
            >
              <Text style={styles.modeText}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, authMode === 'signup' && styles.modeBtnActive]}
              onPress={() => {
                setAuthMode('signup');
                setOtpSent(false);
              }}
            >
              <Text style={styles.modeText}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor="#777"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor="#777"
            secureTextEntry
          />

          {authMode === 'signup' && (
            <TouchableOpacity
              style={styles.privacyRow}
              onPress={() => setAcceptedPrivacy((v) => !v)}
            >
              <Text style={styles.privacyText}>
                {acceptedPrivacy ? '☑' : '☐'} I accept the{' '}
                <Text
                  style={styles.linkText}
                  onPress={() => setPrivacyModalOpen(true)}
                >
                  Privacy Policy
                </Text>
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={authMode === 'signin' ? signIn : signUp}
            disabled={authBusy}
          >
            <Text style={styles.primaryBtnText}>
              {authBusy
                ? 'Please wait...'
                : authMode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleSendOtp}
            disabled={authBusy}
          >
            <Text style={styles.secondaryBtnText}>Send Email Code (OTP)</Text>
          </TouchableOpacity>

          {otpSent && (
            <View style={styles.otpBox}>
              <TextInput
                style={styles.input}
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder="Enter verification code"
                placeholderTextColor="#777"
                keyboardType="number-pad"
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleVerifyOtp}
                disabled={authBusy}
              >
                <Text style={styles.primaryBtnText}>Verify Code</Text>
              </TouchableOpacity>
            </View>
          )}

          {status ? <Text style={styles.statusText}>{status}</Text> : null}
        </ScrollView>

        <Modal visible={privacyModalOpen} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Privacy Policy</Text>
              <Text style={styles.modalBody}>
                BuzzHub uses Supabase Auth for accounts and Supabase Storage for
                uploaded media. Do not share sensitive personal data in public posts.
              </Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => setPrivacyModalOpen(false)}
              >
                <Text style={styles.primaryBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Text style={styles.brand}>BuzzHub</Text>
        <View style={styles.rowGap}>
          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() => setCreateModalOpen(true)}
          >
            <Text style={styles.smallBtnText}>+ Post</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={openProfileModal}>
            <Text style={styles.smallBtnText}>{displayName || 'Profile'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={signOut}>
            <Text style={styles.smallBtnText}>Out</Text>
          </TouchableOpacity>
        </View>
      </View>

      {status ? <Text style={styles.statusBanner}>{status}</Text> : null}

      {activeTab === 'home' && (
        <FlatList
          data={filteredPosts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderPostCard}
          refreshing={refreshing}
          onRefresh={() => loadPosts(token, userId, true)}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.storiesRow}
              >
                {STORY_USERS.map((u) => (
                  <TouchableOpacity
                    key={u.id}
                    style={styles.storyChip}
                    onPress={() => {
                      if (u.isAdd) setCreateModalOpen(true);
                    }}
                  >
                    <Text style={styles.storyName}>{u.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={styles.input}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search posts or authors..."
                placeholderTextColor="#777"
              />

              <View style={styles.filterRow}>
                {['all', 'photos', 'mine'].map((f) => (
                  <TouchableOpacity
                    key={f}
                    style={[
                      styles.filterChip,
                      feedFilter === f && styles.filterChipActive,
                    ]}
                    onPress={() => setFeedFilter(f)}
                  >
                    <Text style={styles.filterText}>{f.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.filterChip}
                  onPress={() =>
                    setSortBy((prev) => (prev === 'newest' ? 'likes' : 'newest'))
                  }
                >
                  <Text style={styles.filterText}>
                    Sort: {sortBy === 'newest' ? 'New' : 'Likes'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No posts match this view yet.</Text>
          }
          contentContainerStyle={styles.listPad}
        />
      )}

      {activeTab === 'photos' && (
        <FlatList
          data={photoPosts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderPostCard}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No photo posts yet.</Text>
          }
          contentContainerStyle={styles.listPad}
        />
      )}

      {activeTab === 'chats' && (
        <View style={{ flex: 1 }}>
          {activeChat ? (
            <View style={{ flex: 1, padding: 12 }}>
              <TouchableOpacity
                style={styles.smallBtn}
                onPress={() => setActiveChatId(null)}
              >
                <Text style={styles.smallBtnText}>← Back to Chats</Text>
              </TouchableOpacity>
              <Text style={styles.chatTitle}>{activeChat.name}</Text>
              <ScrollView style={{ flex: 1, marginVertical: 8 }}>
                {activeChat.messages.map((m) => (
                  <View
                    key={m.id}
                    style={[
                      styles.msgBubble,
                      m.fromMe ? styles.msgMe : styles.msgThem,
                    ]}
                  >
                    <Text style={styles.msgText}>{m.text}</Text>
                  </View>
                ))}
              </ScrollView>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={chatDraft}
                  onChangeText={setChatDraft}
                  placeholder="Type a message..."
                  placeholderTextColor="#777"
                />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={sendDemoMessage}
                >
                  <Text style={styles.primaryBtnText}>Send</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <FlatList
              data={chats}
              keyExtractor={(c) => c.id}
              renderItem={({ item: c }) => (
                <TouchableOpacity
                  style={styles.chatRow}
                  onPress={() => setActiveChatId(c.id)}
                >
                  <View>
                    <Text style={styles.chatTitle}>{c.name}</Text>
                    <Text style={styles.timeText}>{c.lastMsg}</Text>
                  </View>
                  <Text style={styles.timeText}>{c.time}</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      )}

      {activeTab === 'profile' && (
        <ScrollView contentContainerStyle={styles.listPad}>
          <View style={styles.card}>
            <Text style={styles.chatTitle}>{displayName || 'BuzzHub User'}</Text>
            <Text style={styles.timeText}>
              Posts: {myPosts.length} · Saved: {savedIds.length}
            </Text>
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 12 }]}
              onPress={openProfileModal}
            >
              <Text style={styles.primaryBtnText}>Edit Display Name</Text>
            </TouchableOpacity>
          </View>
          {myPosts.map((p) => (
            <View key={p.id}>{renderPostCard({ item: p })}</View>
          ))}
        </ScrollView>
      )}

      <View style={styles.bottomBar}>
        {[
          { key: 'home', label: 'Feed' },
          { key: 'photos', label: 'Photos' },
          { key: 'chats', label: 'Chats' },
          { key: 'profile', label: 'Me' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={styles.bottomBtn}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text
              style={[
                styles.bottomText,
                activeTab === tab.key && styles.bottomTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Modal visible={createModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Post</Text>
            <TextInput
              style={styles.input}
              value={caption}
              onChangeText={setCaption}
              placeholder="What's buzzing?"
              placeholderTextColor="#777"
              multiline
            />
            <TextInput
              style={styles.input}
              value={mediaUrl}
              onChangeText={(txt) => {
                setMediaUrl(txt);
                if (txt.trim()) setPickedMedia(null);
              }}
              placeholder="Image or video URL (optional)"
              placeholderTextColor="#777"
            />
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => pickMediaFromDevice('image')}
              >
                <Text style={styles.secondaryBtnText}>Pick Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => pickMediaFromDevice('video')}
              >
                <Text style={styles.secondaryBtnText}>Pick Video</Text>
              </TouchableOpacity>
            </View>
            {pickedMedia && (
              <Text style={styles.timeText}>
                Selected {pickedMedia.kind}: {pickedMedia.uri.slice(0, 48)}
              </Text>
            )}
            <View style={[styles.rowGap, { marginTop: 12 }]}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={createPost}
                disabled={posting}
              >
                <Text style={styles.primaryBtnText}>
                  {posting ? 'Posting...' : 'Publish'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => setCreateModalOpen(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={profileModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Display Name</Text>
            <TextInput
              style={styles.input}
              value={profileDraft}
              onChangeText={setProfileDraft}
              placeholder="Enter display name"
              placeholderTextColor="#777"
            />
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={saveProfile}
                disabled={savingProfile}
              >
                <Text style={styles.primaryBtnText}>
                  {savingProfile ? 'Saving...' : 'Save'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => setProfileModalOpen(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0d0d12',
    paddingTop: Platform.OS === 'android' ? 8 : 0,
  },
  authWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  brand: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    color: '#a1a1aa',
    marginTop: 4,
    marginBottom: 16,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  modeBtn: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#1b1b24',
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: '#6d28d9',
  },
  modeText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#1b1b24',
    color: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2c2c3a',
  },
  privacyRow: {
    marginBottom: 12,
  },
  privacyText: {
    color: '#d4d4d8',
  },
  linkText: {
    color: '#a78bfa',
    textDecorationLine: 'underline',
  },
  primaryBtn: {
    backgroundColor: '#7c3aed',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#232330',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  secondaryBtnText: {
    color: '#e4e4e7',
    fontWeight: '600',
  },
  otpBox: {
    marginTop: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#16161f',
  },
  statusText: {
    color: '#a78bfa',
    marginTop: 8,
    textAlign: 'center',
  },
  statusBanner: {
    color: '#c4b5fd',
    backgroundColor: '#191526',
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#22222f',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallBtn: {
    backgroundColor: '#232330',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  dangerBtn: {
    backgroundColor: '#3b151c',
  },
  dangerText: {
    color: '#fda4af',
  },
  headerBlock: {
    marginBottom: 8,
  },
  storiesRow: {
    marginBottom: 10,
  },
  storyChip: {
    backgroundColor: '#1d1d29',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#313146',
  },
  storyName: {
    color: '#ffffff',
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#1b1b24',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  filterChipActive: {
    backgroundColor: '#6d28d9',
  },
  filterText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  listPad: {
    padding: 12,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#16161f',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#252534',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  authorText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  timeText: {
    color: '#9ca3af',
    fontSize: 12,
  },
  captionText: {
    color: '#f4f4f5',
    lineHeight: 20,
    marginBottom: 8,
  },
  postImage: {
    width: '100%',
    height: 240,
    borderRadius: 10,
    backgroundColor: '#22222f',
    marginBottom: 8,
  },
  postVideo: {
    width: '100%',
    height: 240,
    borderRadius: 10,
    backgroundColor: '#000000',
    marginBottom: 8,
  },
  videoFallback: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#22222f',
    marginBottom: 8,
  },
  videoFallbackText: {
    color: '#d4d4d8',
    fontSize: 12,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#242432',
  },
  actionBtn: {
    paddingVertical: 4,
  },
  actionText: {
    color: '#d4d4d8',
    fontWeight: '600',
  },
  likedText: {
    color: '#fb7185',
  },
  commentsBox: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#242432',
    gap: 8,
  },
  commentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    backgroundColor: '#1d1d28',
    padding: 8,
    borderRadius: 8,
  },
  commentAuthor: {
    color: '#c4b5fd',
    fontSize: 11,
    fontWeight: '700',
  },
  commentBody: {
    color: '#f4f4f5',
    fontSize: 13,
  },
  commentMetaBtn: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: '600',
  },
  editBox: {
    marginBottom: 8,
  },
  chatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#22222f',
  },
  chatTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  msgBubble: {
    maxWidth: '80%',
    padding: 10,
    borderRadius: 12,
    marginBottom: 8,
  },
  msgMe: {
    alignSelf: 'flex-end',
    backgroundColor: '#6d28d9',
  },
  msgThem: {
    alignSelf: 'flex-start',
    backgroundColor: '#232330',
  },
  msgText: {
    color: '#ffffff',
  },
  emptyText: {
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 24,
  },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#22222f',
    backgroundColor: '#12121a',
  },
  bottomBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  bottomText: {
    color: '#9ca3af',
    fontWeight: '600',
  },
  bottomTextActive: {
    color: '#ffffff',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#16161f',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2b2b3d',
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  modalBody: {
    color: '#d4d4d8',
    lineHeight: 20,
    marginBottom: 14,
  },
});
