/* eslint-disable no-undef */

jest.mock('@livekit/react-native', () => {
  const mockReact = require('react');
  const { View } = require('react-native');
  return {
    registerGlobals: jest.fn(),
    LiveKitRoom: ({ children }) => mockReact.createElement(View, null, children),
    VideoTrack: () => mockReact.createElement(View, null),
    useTracks: () => [],
    useLocalParticipant: () => ({
      localParticipant: {
        setMicrophoneEnabled: jest.fn().mockResolvedValue(undefined),
        setCameraEnabled: jest.fn().mockResolvedValue(undefined),
      },
      isMicrophoneEnabled: true,
      isCameraEnabled: true,
    }),
    useConnectionState: () => 'connected',
    useRoomContext: () => ({
      localParticipant: {
        setMicrophoneEnabled: jest.fn().mockResolvedValue(undefined),
        setCameraEnabled: jest.fn().mockResolvedValue(undefined),
      },
    }),
  };
});

jest.mock('@livekit/react-native-webrtc', () => ({
  RTCView: 'RTCView',
}));

jest.mock('@react-native-firebase/app', () => ({
  getApps: jest.fn(() => []),
}));

jest.mock('@react-native-firebase/auth', () => ({
  getAuth: jest.fn(() => ({ currentUser: null })),
  signInWithPhoneNumber: jest.fn(),
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn().mockResolvedValue(undefined),
  getIdToken: jest.fn().mockResolvedValue('mock-firebase-id-token'),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
  getMany: jest.fn().mockResolvedValue({}),
  setMany: jest.fn().mockResolvedValue(undefined),
  removeMany: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn().mockResolvedValue([]),
  saveDocuments: jest.fn().mockResolvedValue([]),
  types: { allFiles: '*/*', pdf: 'application/pdf', images: 'image/*' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: jest.fn(() => false),
}));
