// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { agentRouter } from './agent';

const { mockGenerateTrustedClientToken, mockMarketSDK, mockCreateAgentVersionHeader, mockMarketUserInfo } =
  vi.hoisted(() => {
    const mockCreateAgentVersionHeader = vi.fn();
    const mockGenerateTrustedClientToken = vi.fn(() => 'trust-token' as string | undefined);
    const mockMarketUserInfo = vi.fn((opts: any) =>
      opts.next({
        ctx: {
          ...opts.ctx,
          marketUserInfo: { email: 'actor@example.com', name: 'Actor', userId: 'user-1' },
        },
      }),
    );
    const mockMarketSDK = {
      agents: {
        createAgent: vi.fn(),
        createAgentVersion: vi.fn(async () => {
          mockCreateAgentVersionHeader(mockMarketSDK.headers['x-lobe-owner-account-id']);
          return { success: true };
        }),
        getAgentDetail: vi.fn(),
      },
      headers: {} as Record<string, string>,
    };

    return {
      mockCreateAgentVersionHeader,
      mockGenerateTrustedClientToken,
      mockMarketSDK,
      mockMarketUserInfo,
    };
  });

vi.mock('@/business/server/trpc-middlewares/rbacPermission', () => ({
  withScopedPermission: vi.fn(() => (opts: any) => opts.next({ ctx: opts.ctx })),
}));

vi.mock('@/database/models/user', () => ({
  UserModel: vi.fn(() => ({
    getUserState: vi.fn(async () => ({ settings: {} })),
  })),
}));

vi.mock('@/libs/trpc/lambda/middleware', () => ({
  marketSDK: vi.fn((opts: any) =>
    opts.next({
      ctx: {
        ...opts.ctx,
        marketSDK: mockMarketSDK,
      },
    }),
  ),
  marketUserInfo: mockMarketUserInfo,
  serverDatabase: vi.fn((opts: any) => opts.next({ ctx: opts.ctx })),
}));

vi.mock('@/libs/trusted-client', () => ({
  generateTrustedClientToken: mockGenerateTrustedClientToken,
}));

describe('agentRouter.publishOrCreate', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockMarketSDK.headers = {};
    mockMarketSDK.agents.getAgentDetail.mockResolvedValue({
      identifier: 'existing-agent',
      name: 'Existing Agent',
      ownerId: 123,
    });
    fetchSpy = vi.spyOn(globalThis, 'fetch' as never);
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ accountId: 999, sub: 'user-1' }), {
        status: 200,
      }),
    );
  });

  it('uses the acting organization account for ownership checks and version uploads', async () => {
    const caller = agentRouter.createCaller({ serverDB: {}, userId: 'user-1' } as any);

    const result = await caller.publishOrCreate({
      actAs: 123,
      identifier: 'existing-agent',
      name: 'Existing Agent',
    });

    expect(result).toEqual({
      identifier: 'existing-agent',
      isNewAgent: false,
      success: true,
    });
    expect(mockMarketSDK.agents.createAgent).not.toHaveBeenCalled();
    expect(mockMarketSDK.agents.createAgentVersion).toHaveBeenCalledWith({
      identifier: 'existing-agent',
      name: 'Existing Agent',
    });
    expect(mockCreateAgentVersionHeader).toHaveBeenCalledWith('123');
    expect(mockMarketSDK.headers['x-lobe-owner-account-id']).toBeUndefined();
  });
});

describe('agentRouter.getOnboardingFull', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateTrustedClientToken.mockReturnValue('trust-token');
    mockMarketUserInfo.mockImplementation((opts: any) =>
      opts.next({
        ctx: {
          ...opts.ctx,
          marketUserInfo: { email: 'actor@example.com', name: 'Actor', userId: 'user-1' },
        },
      }),
    );
    fetchSpy = vi.spyOn(globalThis, 'fetch' as never);
  });

  it('returns an empty catalog when the session has no Market credentials (guest)', async () => {
    mockMarketUserInfo.mockImplementation((opts: any) =>
      opts.next({
        ctx: {
          ...opts.ctx,
          marketUserInfo: undefined,
        },
      }),
    );
    mockGenerateTrustedClientToken.mockReturnValue(undefined);

    const caller = agentRouter.createCaller({ serverDB: {}, userId: 'guest_abc' } as any);
    const result = await caller.getOnboardingFull({ locale: 'en-US' });

    expect(result).toEqual({});
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('soft-fails to an empty catalog on Market Unauthorized instead of 500', async () => {
    fetchSpy.mockResolvedValue(new Response('Unauthorized', { status: 401, statusText: 'Unauthorized' }));

    const caller = agentRouter.createCaller({ serverDB: {}, userId: 'user-1' } as any);
    const result = await caller.getOnboardingFull({ locale: 'en-US' });

    expect(result).toEqual({});
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('returns the Market catalog when authenticated', async () => {
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ featured: [{ identifier: 'demo' }] }), { status: 200 }),
    );

    const caller = agentRouter.createCaller({ serverDB: {}, userId: 'user-1' } as any);
    const result = await caller.getOnboardingFull({ locale: 'en-US' });

    expect(result).toEqual({ featured: [{ identifier: 'demo' }] });
  });
});
