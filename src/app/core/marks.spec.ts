import { averageOf, averages, presence, toNames, toPoints } from './marks';

describe('marks', () => {
  it('weigh every test the same, whatever it was out of', () => {
    expect(
      averageOf([
        { points: 5, outOf: 10 },
        { points: 50, outOf: 50 },
      ]),
    ).toBe(0.75);
    expect(averageOf([])).toBeNull();
    const { ofStudents, ofTests } = averages(
      [{ id: 't', title: '', outOf: 10, heldOn: '' }],
      [
        { test: 't', student: 'a', points: 10 },
        { test: 't', student: 'b', points: 5 },
        { test: 'gone', student: 'a', points: 0 },
      ],
    );
    expect(ofStudents.get('a')).toBe(1);
    expect(ofTests.get('t')).toBe(0.75);
  });

  it('are numbers in the range, or nothing', () => {
    expect(toPoints(' 7,5 ', 10)).toEqual({ points: 7.5 });
    expect(toPoints('', 10)).toEqual({ points: null });
    for (const wrong of ['11', '-1', 'ten']) expect(toPoints(wrong, 10)).toBeNull();
  });
});

describe('a class', () => {
  it('can be pasted as a list', () => {
    expect(toNames('1. Adam Samy\n2) Omar\n\n  Omar \n3 - Noah')).toEqual(['Adam Samy', 'Omar', 'Noah']);
  });

  it('counts the late ones as there', () => {
    expect(presence([{ mark: 'here' }, { mark: 'late' }, { mark: 'away' }, { mark: 'here' }])).toBe(0.75);
  });
});
