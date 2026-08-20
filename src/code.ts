// This file runs in the Figma plugin's main thread
/// <reference types="@figma/plugin-typings" />

// @ts-ignore - __html__ is provided by Figma at runtime
figma.showUI(__html__, { width: 400, height: 600 });

// Recursively find all text nodes within a given node
function findTextNodesRecursively(node: SceneNode): TextNode[] {
  // Ignore hidden or locked nodes
  if (!node.visible || node.locked) {
    return [];
  }

  const textNodes: TextNode[] = [];
  if (node.type === "TEXT") {
    textNodes.push(node);
  } else if ("children" in node) {
    for (const child of node.children) {
      textNodes.push(...findTextNodesRecursively(child as SceneNode));
    }
  }
  return textNodes;
}

// Monitor selection changes
figma.on("selectionchange", () => {
  const selection = figma.currentPage.selection;
  const textNodesData: { id: string; text: string }[] = [];
  const seenIds = new Set<string>();

  for (const node of selection) {
    const foundNodes = findTextNodesRecursively(node);
    for (const textNode of foundNodes) {
      if (!seenIds.has(textNode.id)) {
        seenIds.add(textNode.id);
        textNodesData.push({ id: textNode.id, text: textNode.characters });
      }
    }
  }
  
  figma.ui.postMessage({ type: "selection-changed", textNodes: textNodesData });
});

// Handle messages from UI
figma.ui.onmessage = async (msg: any) => {
  if (msg.type === "get-selected-text") {
    const selection = figma.currentPage.selection;
    let allTextNodes: { id: string; text: string; name: string }[] = [];

    for (const node of selection) {
      const foundNodes = findTextNodesRecursively(node);
      for (const textNode of foundNodes) {
        // Avoid duplicates
        if (!allTextNodes.some((n) => n.id === textNode.id)) {
          allTextNodes.push({
            id: textNode.id,
            text: textNode.characters,
            name: textNode.name,
          });
        }
      }
    }

    if (allTextNodes.length === 0) {
      figma.ui.postMessage({
        type: "no-text-selected",
        message: "Please select at least one text node or a group/frame containing text.",
      });
      return;
    }

    figma.ui.postMessage({
      type: "selected-text",
      textNodes: allTextNodes,
    });
  }

  if (msg.type === "apply-suggestion") {
    try {
      const node = await figma.getNodeByIdAsync(msg.nodeId);
      if (node && node.type === "TEXT") {
        let fontsToLoad: FontName[] = [];
        if (node.fontName === figma.mixed) {
           if (node.characters.length > 0) {
               fontsToLoad = node.getRangeAllFontNames(0, node.characters.length);
           } else {
               throw new Error("Cannot apply text to empty node with mixed fonts");
           }
        } else {
            fontsToLoad.push(node.fontName as FontName);
        }
        
        await Promise.all(fontsToLoad.map(font => figma.loadFontAsync(font)));
        
        node.characters = msg.newText;
        figma.ui.postMessage({
          type: "suggestion-applied",
          nodeId: msg.nodeId,
        });
      }
    } catch (error) {
      figma.ui.postMessage({
        type: "apply-error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  if (msg.type === "notify") {
    figma.notify(msg.message);
  }

  if (msg.type === "close") {
    figma.closePlugin();
  }

  if (msg.type === "save-settings") {
    await figma.clientStorage.setAsync("copy-helper-settings", msg.settings);
  }

  if (msg.type === "load-settings") {
    const settings = await figma.clientStorage.getAsync("copy-helper-settings");
    figma.ui.postMessage({ type: "settings-loaded", settings });
  }
};

