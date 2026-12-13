import test from 'node:test'
import assert from 'node:assert/strict'
import {parseCoachReply} from './ai.mjs'
test('coach actions are restricted to known screens and plain replies still work',()=>{
 assert.deepEqual(parseCoachReply('Keep going!'),{reply:'Keep going!',actions:[]})
 assert.deepEqual(parseCoachReply(JSON.stringify({reply:'Preview a workout',actions:['short-workout','delete-account','short-workout','food-log','https://bad.example','review','training']})),{reply:'Preview a workout',actions:['short-workout','food-log','review']})
})
