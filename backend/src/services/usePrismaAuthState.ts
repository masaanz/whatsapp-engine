import { AuthenticationCreds, AuthenticationState, SignalDataTypeMap, initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import prisma from '../utils/prisma';

export const usePrismaAuthState = async (sessionId: string): Promise<{ state: AuthenticationState, saveCreds: () => Promise<void> }> => {
  const session = await prisma.whatsappSession.findUnique({
    where: { id: sessionId },
  });

  let creds: AuthenticationCreds;
  let keys: any = {};

  if (session && session.authState) {
    const parsed = JSON.parse(JSON.stringify(session.authState), BufferJSON.reviver);
    creds = parsed.creds;
    keys = parsed.keys;
  } else {
    creds = initAuthCreds();
    keys = {};
  }

  const saveState = async () => {
    const authStateStr = JSON.stringify({ creds, keys }, BufferJSON.replacer);
    await prisma.whatsappSession.update({
      where: { id: sessionId },
      data: {
        authState: JSON.parse(authStateStr),
      },
    });
  };

  return {
    state: {
      creds,
      keys: {
        get: (type, ids) => {
          const key = keys[type];
          return ids.reduce((dict, id) => {
            let value = key?.[id];
            if (value) {
              if (type === 'app-state-sync-key') {
                value = Buffer.from(value, 'base64');
              }
              dict[id] = value;
            }
            return dict;
          }, {} as any);
        },
        set: (data) => {
          for (const _key in data) {
            const key = _key as keyof SignalDataTypeMap;
            keys[key] = keys[key] || {};
            Object.assign(keys[key], data[key]);
          }
          saveState();
        }
      }
    },
    saveCreds: () => saveState()
  };
};
