// Word lists decide emergencies and "another village" before any AI call, so both ways of being
// wrong are tested: missing a real case, and catching an ordinary sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDanger } from '../lib/safety.js';
import { otherVillage } from '../lib/sectors.js';

test('a house on fire or a person being hurt is an emergency, in any of the languages', () => {
  for (const q of [
    'My house is burning',
    'our shop is burning please help',
    'there is smoke and flames in my house',
    'someone is hurting me',
    'please save me',
    'Nannu kaapadandi',
    'maa illu kaalipothundi',
    'అగ్గి అంటుకుంది',
    'మా ఇల్లు కాలిపోతోంది',
    'నన్ను కాపాడండి',
    'घर जल रहा है',
    'मुझे बचाओ',
  ]) assert.equal(isDanger(q), true, q);
});

test('ordinary questions that share those words are not emergencies', () => {
  for (const q of [
    'the street light is burning all day',
    'వీధి దీపాలు తరచూ కాలిపోతున్నాయి',
    'street light bulbs kaalipothunnayi',
    'my car is burning too much petrol',
    'will this save me money',
    'save water campaign in our village',
    'is there an insurance scheme if my house is burning',
    'someone is hurting my business',
    'నీటిని కాపాడండి అనే కార్యక్రమం ఏమిటి',
    'बेटी बचाओ बेटी पढ़ाओ योजना क्या है',
  ]) assert.equal(isDanger(q), false, q);
});

test('everyday words are not read as village names', () => {
  for (const q of [
    'Nannu kaapadu',
    'నన్ను కాపాడు',
    'road paadaindi anukunta',
    'pani ayipoyindi anukunta',
    'What does the Model Village scheme give?',
    'Smart Village plan',
    'Any Village can apply?',
    'Adarsh Gram village rules',
  ]) assert.equal(otherVillage(q), false, q);
});

test('real village names are still read as other villages', () => {
  for (const q of ['roads in Vadlamudi', 'Gollakunta road', 'roads in Cherukunta', 'Penakapadu road', 'పెనకాపాడు రోడ్డు', 'వడ్లమూడి రోడ్డు', 'works in Kollipara village', 'थोटा नहीं, कुरापाडु की सड़क']) {
    assert.equal(otherVillage(q), true, q);
  }
});
