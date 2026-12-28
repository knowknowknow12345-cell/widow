import { interlude01Done, type RaidSave } from './RaidSave';

/**
 * Missions on the hideout's case board (아지트 임무 선택, STAGE 02 명세 45). Text is fixed by the specs: only
 * what Widow knows now, from what the informant sold her. The three organisations raided before the game are
 * undecided: do not add them. A new mission = one entry here + its start function in `Game.missions`.
 */
export type MissionStatus = 'locked' | 'available' | 'done';

export interface Mission {
  id: string;
  /** 'STAGE 02' */
  code: string;
  name: string;
  target: string;
  /** Where (a case still open). */
  place?: string;
  outline: readonly string[];
  /** Empty for a closed case. */
  goal: string;
  /** Question before leaving. */
  ask: string;
  /** Picture on the file (`MissionRenderer`). */
  photo: 'seungsa' | 'harbor';
  status(save: RaidSave): MissionStatus;
}

export const MISSIONS: readonly Mission[] = [
  {
    id: 'stage01', code: 'STAGE 01', name: '승사전자', target: '승사전자',
    outline: ['전기세를 아끼려고 AT 에너지를 연구하던 회사.', '아포크라파와는 관련이 없었다.'],
    goal: '', ask: '', photo: 'seungsa',
    status: (s) => (s.stage01.stageClear ? 'done' : 'locked'),
  },
  {
    id: 'stage02', code: 'STAGE 02', name: '밤의 항구', target: '천항그룹', place: '천항그룹 항만 물류 시설',
    outline: [
      '해외 화물을 취급하는 물류 회사.',
      '표면적으로는 정상적인 해상 운송 사업을 운영하고 있지만, 불법 밀수 거래에 관여하고 있다.',
      '정보상에게서 아포크라파와 거래한 기록이 있다는 정보를 입수했다.',
    ],
    goal: '아포크라파와의 거래 기록 및 관련 단서 확보',
    ask: '밤의 항구로 출발하시겠습니까?', photo: 'harbor',
    status: (s) => (s.stage02.stageClear ? 'done' : interlude01Done(s.interlude01) ? 'available' : 'locked'),
  },
];

export const MISSION_TAG: Record<MissionStatus, string> = { locked: '', available: '신규', done: '완료' };
export const MISSION_STATE: Record<MissionStatus, string> = { locked: '', available: '출발 가능', done: '완료' };

export interface MissionEntry { mission: Mission; status: MissionStatus }

/** What the board shows: finished cases and missions that can be started. Derived from the save, never stored twice. */
export const missionList = (save: RaidSave): MissionEntry[] =>
  MISSIONS.map((mission) => ({ mission, status: mission.status(save) })).filter((e) => e.status !== 'locked');
