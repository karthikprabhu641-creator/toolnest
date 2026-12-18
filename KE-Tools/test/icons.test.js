const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const KE = {};
let treeWalkerCalls = 0;
const document = {
  createTreeWalker(root){
    treeWalkerCalls += 1;
    let visited = false;
    return {
      nextNode(){
        if(visited) return null;
        visited = true;
        return root.textNode || null;
      },
    };
  },
  createDocumentFragment(){
    return {
      children:[],
      appendChild(node){ this.children.push(node); },
    };
  },
  createElement(tagName){
    return {tagName, innerHTML:"", className:""};
  },
  createTextNode(nodeValue){
    return {nodeValue};
  },
};
const source = fs.readFileSync(path.join(__dirname, "../js/icons.js"), "utf8");
vm.runInNewContext(source, {
  window:{KE},
  KE,
  document,
  Node:{TEXT_NODE:3},
  NodeFilter:{SHOW_TEXT:4},
});

test("skips tree walking when inserted text contains no replaceable icons", () => {
  treeWalkerCalls = 0;
  KE.Icons.replaceEmojiText({nodeType:1, textContent:"A regular tool result."});
  assert.equal(treeWalkerCalls, 0);
});

test("continues replacing mapped emoji in inserted text", () => {
  treeWalkerCalls = 0;
  let replacement;
  const textNode = {
    nodeValue:"🔒 Password",
    parentNode:{
      replaceChild(fragment){ replacement = fragment; },
    },
  };
  KE.Icons.replaceEmojiText({nodeType:1, textContent:"🔒 Password", textNode});

  assert.equal(treeWalkerCalls, 1);
  assert.equal(replacement.children[0].className, "ke-inline-icon");
  assert.equal(replacement.children[1].nodeValue, " Password");
});
