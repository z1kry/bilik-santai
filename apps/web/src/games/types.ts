import type {
  FinishRoundPayload,
  PhoneStateUpdate,
  PlayerInputPayload,
  ReactionEvent,
  RoomState,
} from '@bilik-santai/shared';

export type InputHandler = (
  playerId: string,
  input: PlayerInputPayload,
  serverTs: number,
) => void;

export interface HostGameProps {
  room: RoomState;
  reactions?: ReactionEvent[];
  onSendPhoneState: (state: PhoneStateUpdate, targetPlayerId?: string) => void;
  onFinishRound: (payload: FinishRoundPayload) => void;
  onExitToLobby: () => void;
  subscribeInputs: (handler: InputHandler) => () => void;
}
