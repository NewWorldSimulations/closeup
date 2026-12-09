// Pure game rules. No DOM, no randomness: the whole game is a plain JSON
// state object and applyMove(state, move) returns the next state.
// Keeping it this way means networking later only has to pass moves around.
(function (global) {
  'use strict';

  // Fraction of the picture visible at each stage, hardest first.
  const ZOOM_LEVELS = [0.04, 0.08, 0.15, 0.28, 0.5, 1];
  // Points for a correct guess at each stage.
  const POINTS = [6, 5, 4, 3, 2, 1];

  /**
   * @param {string[]} playerNames
   * @param {Array<{pictureId:string, answer:string, aliases:string[],
   *                lookalikes:string[], focus:{x:number,y:number},
   *                excluded:number[]}>} rounds
   */
  function createGame(playerNames, rounds) {
    const state = {
      version: 1,
      players: playerNames.map((name) => ({ name, score: 0 })),
      rounds,
      roundIndex: 0,
      phase: 'guessing', // 'guessing' | 'roundOver' | 'gameOver'
      stage: 0,
      queue: [], // players still to guess at this stage; queue[0] is up now
      guesses: [], // this round: { player, text, stage, correct, pass }
      result: null, // when the round is over: { winner, points }
    };
    state.queue = stageQueue(state);
    return state;
  }

  // Players who guess this round (whoever added the photo sits it out).
  function eligiblePlayers(state) {
    const excluded = state.rounds[state.roundIndex].excluded || [];
    const all = state.players.map((_, i) => i);
    const eligible = all.filter((i) => !excluded.includes(i));
    return eligible.length ? eligible : all;
  }

  // Everyone guesses once per stage; who goes first rotates every stage and
  // every round, so nobody always gets first look at a new zoom level.
  function stageQueue(state) {
    const eligible = eligiblePlayers(state);
    const start = (state.roundIndex + state.stage) % eligible.length;
    return eligible.slice(start).concat(eligible.slice(0, start));
  }

  function currentPlayer(state) {
    return state.phase === 'guessing' ? state.queue[0] : null;
  }

  function currentRound(state) {
    return state.rounds[state.roundIndex];
  }

  function win(s, player, stage) {
    const points = POINTS[stage];
    s.players[player].score += points;
    s.phase = 'roundOver';
    s.queue = [];
    s.result = { winner: player, points };
    return s;
  }

  function applyMove(state, move) {
    const s = structuredClone(state);

    switch (move.type) {
      case 'guess':
      case 'pass': {
        if (s.phase !== 'guessing') throw new Error('Nobody is guessing right now');
        const player = s.queue.shift();
        const round = currentRound(s);
        const text = move.type === 'guess' ? String(move.text || '').trim() : '';
        const pass = text === '';
        const correct = !pass &&
          global.Answers.isMatch(text, [round.answer, ...(round.aliases || [])], round.lookalikes || []);
        s.guesses.push({ player, text, stage: s.stage, correct, pass });

        if (correct) return win(s, player, s.stage);

        if (s.queue.length === 0) {
          if (s.stage === ZOOM_LEVELS.length - 1) {
            s.phase = 'roundOver';
            s.result = { winner: null, points: 0 };
          } else {
            s.stage += 1;
            s.queue = stageQueue(s);
          }
        }
        return s;
      }

      // The group agrees the last wrong guess should count after all.
      case 'overrule': {
        const last = s.guesses[s.guesses.length - 1];
        if (!last || last.correct || last.pass) throw new Error('Nothing to overrule');
        if (s.phase === 'roundOver' && s.result.winner !== null) throw new Error('Round already won');
        if (s.phase === 'gameOver') throw new Error('Game is over');
        last.correct = true;
        last.overruled = true;
        return win(s, last.player, last.stage);
      }

      case 'nextRound': {
        if (s.phase !== 'roundOver') throw new Error('Round is not over');
        if (s.roundIndex === s.rounds.length - 1) {
          s.phase = 'gameOver';
          return s;
        }
        s.roundIndex += 1;
        s.stage = 0;
        s.guesses = [];
        s.result = null;
        s.phase = 'guessing';
        s.queue = stageQueue(s);
        return s;
      }

      default:
        throw new Error('Unknown move: ' + move.type);
    }
  }

  global.CloseUp = {
    ZOOM_LEVELS,
    POINTS,
    createGame,
    applyMove,
    currentPlayer,
    currentRound,
    eligiblePlayers,
  };
})(window);
