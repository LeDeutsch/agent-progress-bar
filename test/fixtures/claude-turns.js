"use strict";
// Real hook events of Claude Code 2.1.355 (2027-01-01), caught by a hook that wrote down
// everything it was given, in headless sessions:
// - permission: two Bash calls sent together (one PostToolBatch for both), then a Write the
//   session may not do: PermissionRequest, refused, and no PostToolUse, only its PostToolBatch.
// - interrupt: a long Bash command, then the stop an Agent SDK sends (the same as Esc):
//   Interrupt, and no Stop after it.
// Same order and timing (ms since the first event); paths moved to a made-up user, texts cut.
module.exports = {
 "permission": [
  [
   0,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "UserPromptSubmit"
   }
  ],
  [
   1557,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PreToolUse",
    "tool_name": "Bash",
    "tool_input": {
     "command": "node -e \"console.log(1)\"",
     "description": "One"
    },
    "tool_use_id": "toolu_016jsVdtb2Y8b2i9rEArSvJq"
   }
  ],
  [
   2394,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PostToolUse",
    "tool_name": "Bash",
    "tool_input": {
     "command": "node -e \"console.log(1)\"",
     "description": "One"
    },
    "tool_response": {
     "interrupted": false
    },
    "tool_use_id": "toolu_016jsVdtb2Y8b2i9rEArSvJq",
    "duration_ms": 609
   }
  ],
  [
   2618,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PreToolUse",
    "tool_name": "Bash",
    "tool_input": {
     "command": "node -e \"console.log(2)\"",
     "description": "Two"
    },
    "tool_use_id": "toolu_01LH6XzXpsXtPL42DR4HNXG4"
   }
  ],
  [
   3107,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PostToolUse",
    "tool_name": "Bash",
    "tool_input": {
     "command": "node -e \"console.log(2)\"",
     "description": "Two"
    },
    "tool_response": {
     "interrupted": false
    },
    "tool_use_id": "toolu_01LH6XzXpsXtPL42DR4HNXG4",
    "duration_ms": 261
   }
  ],
  [
   3327,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PostToolBatch",
    "tool_calls": [
     {
      "tool_name": "Bash",
      "tool_use_id": "toolu_016jsVdtb2Y8b2i9rEArSvJq"
     },
     {
      "tool_name": "Bash",
      "tool_use_id": "toolu_01LH6XzXpsXtPL42DR4HNXG4"
     }
    ]
   }
  ],
  [
   4316,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PreToolUse",
    "tool_name": "Write",
    "tool_input": {
     "file_path": "C:\\Users\\me\\AppData\\Local\\Temp\\claude\\s\\000000000000\\scratchpad\\xeneon\\capture\\work\\note.txt",
     "content": "x"
    },
    "tool_use_id": "toolu_01SdZXE8N4Vh22TMrELNT6BF"
   }
  ],
  [
   4538,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PermissionRequest",
    "tool_name": "Write",
    "tool_input": {
     "file_path": "C:\\Users\\me\\AppData\\Local\\Temp\\claude\\s\\000000000000\\scratchpad\\xeneon\\capture\\work\\note.txt",
     "content": "x"
    },
    "permission_suggestions": [
     {
      "type": "setMode",
      "mode": "acceptEdits",
      "destination": "session"
     }
    ]
   }
  ],
  [
   4752,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "PostToolBatch",
    "tool_calls": [
     {
      "tool_name": "Write",
      "tool_use_id": "toolu_01SdZXE8N4Vh22TMrELNT6BF"
     }
    ]
   }
  ],
  [
   6246,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "permission_mode": "default",
    "hook_event_name": "Stop",
    "stop_hook_active": false,
    "background_tasks": [],
    "session_crons": []
   }
  ],
  [
   6486,
   {
    "session_id": "17fa3c0d-0fba-4eac-813a-db5de55dec38",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\17fa3c0d-0fba-4eac-813a-db5de55dec38.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "1d33efe7-7e8a-4944-b9e3-34bad358b3c8",
    "hook_event_name": "SessionEnd",
    "reason": "other"
   }
  ]
 ],
 "interrupt": [
  [
   0,
   {
    "session_id": "3e888ad9-e076-4c53-85ec-c56c48f791e7",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\3e888ad9-e076-4c53-85ec-c56c48f791e7.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "fd71b61e-8730-48dd-b2e5-f82e67593349",
    "permission_mode": "default",
    "hook_event_name": "UserPromptSubmit"
   }
  ],
  [
   892,
   {
    "session_id": "3e888ad9-e076-4c53-85ec-c56c48f791e7",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\3e888ad9-e076-4c53-85ec-c56c48f791e7.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "fd71b61e-8730-48dd-b2e5-f82e67593349",
    "permission_mode": "default",
    "hook_event_name": "PreToolUse",
    "tool_name": "Bash",
    "tool_input": {
     "command": "node -e \"setTimeout(()=>{},40000)\"",
     "description": "Long wait"
    },
    "tool_use_id": "toolu_01XJeiaVUED3KMtYNqSkmZ9e"
   }
  ],
  [
   11387,
   {
    "session_id": "3e888ad9-e076-4c53-85ec-c56c48f791e7",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\3e888ad9-e076-4c53-85ec-c56c48f791e7.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "fd71b61e-8730-48dd-b2e5-f82e67593349",
    "permission_mode": "default",
    "hook_event_name": "Interrupt",
    "source": "user",
    "reason": "stop",
    "via": "client"
   }
  ],
  [
   19420,
   {
    "session_id": "3e888ad9-e076-4c53-85ec-c56c48f791e7",
    "transcript_path": "C:\\Users\\me\\.claude\\projects\\C--work\\3e888ad9-e076-4c53-85ec-c56c48f791e7.jsonl",
    "cwd": "C:\\work",
    "prompt_id": "fd71b61e-8730-48dd-b2e5-f82e67593349",
    "hook_event_name": "SessionEnd",
    "reason": "other"
   }
  ]
 ]
};
