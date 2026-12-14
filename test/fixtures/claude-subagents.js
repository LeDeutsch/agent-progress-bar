"use strict";
// Real hook events of Claude Code 2.1.322 (2026-12-14), caught by a hook that wrote down
// everything it was given, in sessions that started two subagents each:
// - background: "Sleep A" in the foreground, "Sleep B" with run_in_background. Their sleep
//   was refused; A ran it in the background instead, then waited for it.
// - foreground: "Count A" and "Count B" side by side in the foreground, each running a Node
//   timer (6 s, 8 s) in the foreground; A stops while B's timer still runs.
// `meta`: what Claude Code noted about each subagent (subagents/agent-<id>.meta.json).
// Same ids, order and timing (ms since the first event); paths moved to a made-up user, the
// agents' prompts and answers cut.
module.exports = {
 "background": {
  "meta": {
   "a18a03782b31e4e6d": {
    "toolUseId": "toolu_019HiVmZQXdT5tkYLJENb5pz",
    "description": "Sleep A",
    "requestShape": "foreground"
   },
   "a80a4e9d22cadabd5": {
    "toolUseId": "toolu_016G6Pt4fQbBkpaBBgDYmtDY",
    "description": "Sleep B",
    "requestShape": "background"
   }
  },
  "events": [
   [
    0,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "hook_event_name": "PreToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Sleep A",
      "prompt": "Run exactly this Bash command with descr",
      "subagent_type": "general-purpose",
      "run_in_background": false
     },
     "tool_use_id": "toolu_019HiVmZQXdT5tkYLJENb5pz"
    }
   ],
   [
    129,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "agent_id": "a18a03782b31e4e6d",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStart"
    }
   ],
   [
    390,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "hook_event_name": "PreToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Sleep B",
      "prompt": "Run exactly this Bash command with descr",
      "subagent_type": "general-purpose",
      "run_in_background": true
     },
     "tool_use_id": "toolu_016G6Pt4fQbBkpaBBgDYmtDY"
    }
   ],
   [
    508,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "hook_event_name": "PostToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Sleep B",
      "prompt": "Run exactly this Bash command with descr",
      "subagent_type": "general-purpose",
      "run_in_background": true
     },
     "tool_response": {
      "isAsync": true,
      "status": "async_launched",
      "agentId": "a80a4e9d22cadabd5",
      "description": "Sleep B"
     },
     "tool_use_id": "toolu_016G6Pt4fQbBkpaBBgDYmtDY",
     "duration_ms": 8
    }
   ],
   [
    509,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "agent_id": "a80a4e9d22cadabd5",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStart"
    }
   ],
   [
    3380,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "agent_id": "a18a03782b31e4e6d",
     "agent_type": "general-purpose",
     "hook_event_name": "PreToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "sleep 25 && echo done-a",
      "description": "Wait A",
      "run_in_background": true
     },
     "tool_use_id": "toolu_01M6hETEULSNWbJR8AD3EAPN"
    }
   ],
   [
    4415,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "agent_id": "a80a4e9d22cadabd5",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStop",
     "stop_hook_active": false,
     "agent_transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471\\subagents\\agent-a80a4e9d22cadabd5.jsonl",
     "last_assistant_message": "ok",
     "background_tasks": [
      {
       "id": "a80a4e9d22cadabd5",
       "type": "subagent",
       "status": "running",
       "description": "Sleep B",
       "agent_type": "general-purpose"
      }
     ],
     "session_crons": []
    }
   ],
   [
    4671,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "agent_id": "a18a03782b31e4e6d",
     "agent_type": "general-purpose",
     "hook_event_name": "PostToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "sleep 25 && echo done-a",
      "description": "Wait A",
      "run_in_background": true
     },
     "tool_response": {
      "stdout": "",
      "stderr": "",
      "interrupted": false,
      "isImage": false,
      "noOutputExpected": false,
      "backgroundTaskId": "bnm2bo91j",
      "backgroundEndsWithFinalResponse": true
     },
     "tool_use_id": "toolu_01M6hETEULSNWbJR8AD3EAPN",
     "duration_ms": 1175
    }
   ],
   [
    7930,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "agent_id": "a18a03782b31e4e6d",
     "agent_type": "general-purpose",
     "hook_event_name": "PreToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "until grep -q \"done-a\" \"C:/Users/me/AppData/Local/Temp/claude/0000000000000000/655e3538-e34e-47d8-91d9-2304e6f70471/tasks/bnm2bo91j.output\"; do sleep 1; done; echo \"background wait finished: done-a\"",
      "description": "Wait for background sleep to print done-a"
     },
     "tool_use_id": "toolu_016qEEPuFiiXGgAHcxeMxXRw"
    }
   ],
   [
    9514,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "agent_id": "a18a03782b31e4e6d",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStop",
     "stop_hook_active": false,
     "agent_transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471\\subagents\\agent-a18a03782b31e4e6d.jsonl",
     "last_assistant_message": "ok",
     "background_tasks": [
      {
       "id": "bnm2bo91j",
       "type": "shell",
       "status": "running",
       "description": "Wait A",
       "command": "sleep 25 && echo done-a"
      },
      {
       "id": "bwschqs6m",
       "type": "shell",
       "status": "running",
       "description": "Wait for background sleep to print done-a",
       "command": "until grep -q \"done-a\" \"C:/Users/me/AppData/Local/Temp/claude/0000000000000000/655e3538-e34e-47d8-91d9-2304e6f70471/tasks/bnm2bo91j.output\"; do sleep 1; done; echo \"background wait finished: done-a\""
      }
     ],
     "session_crons": []
    }
   ],
   [
    9715,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "hook_event_name": "PostToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Sleep A",
      "prompt": "Run exactly this Bash command with descr",
      "subagent_type": "general-purpose",
      "run_in_background": false
     },
     "tool_response": {
      "status": "completed",
      "agentId": "a18a03782b31e4e6d",
      "agentType": "general-purpose",
      "totalDurationMs": 9575
     },
     "tool_use_id": "toolu_019HiVmZQXdT5tkYLJENb5pz",
     "duration_ms": 9582
    }
   ],
   [
    13376,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "permission_mode": "default",
     "hook_event_name": "Stop",
     "stop_hook_active": false,
     "last_assistant_message": "ok",
     "background_tasks": [],
     "session_crons": []
    }
   ],
   [
    14996,
    {
     "session_id": "655e3538-e34e-47d8-91d9-2304e6f70471",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\655e3538-e34e-47d8-91d9-2304e6f70471.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "cf90a9ab-d1bb-460d-99d0-766e8697b2c1",
     "hook_event_name": "SessionEnd",
     "reason": "other"
    }
   ]
  ]
 },
 "foreground": {
  "meta": {
   "a1be9cf70429231c0": {
    "toolUseId": "toolu_01S8XEQUm9AH42iqhYUMYw68",
    "description": "Count B",
    "requestShape": "foreground"
   },
   "a667cda65ca630fb0": {
    "toolUseId": "toolu_01LyGzSVfTnUrfRE9mtsVwG1",
    "description": "Count A",
    "requestShape": "foreground"
   }
  },
  "events": [
   [
    0,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "hook_event_name": "PreToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Count A",
      "prompt": "Run this exact Bash command in the foreg",
      "subagent_type": "general-purpose",
      "run_in_background": false
     },
     "tool_use_id": "toolu_01LyGzSVfTnUrfRE9mtsVwG1"
    }
   ],
   [
    126,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "agent_id": "a667cda65ca630fb0",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStart"
    }
   ],
   [
    426,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "hook_event_name": "PreToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Count B",
      "prompt": "Run this exact Bash command in the foreg",
      "subagent_type": "general-purpose",
      "run_in_background": false
     },
     "tool_use_id": "toolu_01S8XEQUm9AH42iqhYUMYw68"
    }
   ],
   [
    559,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "agent_id": "a1be9cf70429231c0",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStart"
    }
   ],
   [
    1935,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "agent_id": "a667cda65ca630fb0",
     "agent_type": "general-purpose",
     "hook_event_name": "PreToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "node -e \"setTimeout(()=>console.log(1),6000)\"",
      "timeout": 120000,
      "description": "Timer A"
     },
     "tool_use_id": "toolu_01DYi9PMe1Ge3oEttMUn94wx"
    }
   ],
   [
    2561,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "agent_id": "a1be9cf70429231c0",
     "agent_type": "general-purpose",
     "hook_event_name": "PreToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "node -e \"setTimeout(()=>console.log(2),8000)\"",
      "description": "Timer B: run an 8-second Node timer in the foreground"
     },
     "tool_use_id": "toolu_01GtU8WPDzzPaR6r42dF3AM2"
    }
   ],
   [
    9401,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "agent_id": "a667cda65ca630fb0",
     "agent_type": "general-purpose",
     "hook_event_name": "PostToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "node -e \"setTimeout(()=>console.log(1),6000)\"",
      "timeout": 120000,
      "description": "Timer A"
     },
     "tool_response": {
      "stdout": "1",
      "stderr": "",
      "interrupted": false,
      "isImage": false,
      "noOutputExpected": false
     },
     "tool_use_id": "toolu_01DYi9PMe1Ge3oEttMUn94wx",
     "duration_ms": 7325
    }
   ],
   [
    10189,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "agent_id": "a667cda65ca630fb0",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStop",
     "stop_hook_active": false,
     "agent_transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326\\subagents\\agent-a667cda65ca630fb0.jsonl",
     "last_assistant_message": "ok",
     "background_tasks": [],
     "session_crons": []
    }
   ],
   [
    10331,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "hook_event_name": "PostToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Count A",
      "prompt": "Run this exact Bash command in the foreg",
      "subagent_type": "general-purpose",
      "run_in_background": false
     },
     "tool_response": {
      "status": "completed",
      "agentId": "a667cda65ca630fb0",
      "agentType": "general-purpose",
      "totalDurationMs": 10224
     },
     "tool_use_id": "toolu_01LyGzSVfTnUrfRE9mtsVwG1",
     "duration_ms": 10226
    }
   ],
   [
    11367,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "agent_id": "a1be9cf70429231c0",
     "agent_type": "general-purpose",
     "hook_event_name": "PostToolUse",
     "tool_name": "Bash",
     "tool_input": {
      "command": "node -e \"setTimeout(()=>console.log(2),8000)\"",
      "description": "Timer B: run an 8-second Node timer in the foreground"
     },
     "tool_response": {
      "stdout": "2",
      "stderr": "",
      "interrupted": false,
      "isImage": false,
      "noOutputExpected": false
     },
     "tool_use_id": "toolu_01GtU8WPDzzPaR6r42dF3AM2",
     "duration_ms": 8677
    }
   ],
   [
    12173,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "agent_id": "a1be9cf70429231c0",
     "agent_type": "general-purpose",
     "hook_event_name": "SubagentStop",
     "stop_hook_active": false,
     "agent_transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326\\subagents\\agent-a1be9cf70429231c0.jsonl",
     "last_assistant_message": "ok",
     "background_tasks": [],
     "session_crons": []
    }
   ],
   [
    12326,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "hook_event_name": "PostToolUse",
     "tool_name": "Agent",
     "tool_input": {
      "description": "Count B",
      "prompt": "Run this exact Bash command in the foreg",
      "subagent_type": "general-purpose",
      "run_in_background": false
     },
     "tool_response": {
      "status": "completed",
      "agentId": "a1be9cf70429231c0",
      "agentType": "general-purpose",
      "totalDurationMs": 11753
     },
     "tool_use_id": "toolu_01S8XEQUm9AH42iqhYUMYw68",
     "duration_ms": 11755
    }
   ],
   [
    14217,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "permission_mode": "default",
     "hook_event_name": "Stop",
     "stop_hook_active": false,
     "last_assistant_message": "ok",
     "background_tasks": [],
     "session_crons": []
    }
   ],
   [
    15843,
    {
     "session_id": "c57ba2f9-286a-4e23-82f9-040e4f3d6326",
     "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\c57ba2f9-286a-4e23-82f9-040e4f3d6326.jsonl",
     "cwd": "C:\\work",
     "prompt_id": "8c6082f6-f38e-4954-8711-ac3f45211967",
     "hook_event_name": "SessionEnd",
     "reason": "other"
    }
   ]
  ]
 }
};
