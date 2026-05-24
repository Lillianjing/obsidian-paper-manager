#!/usr/bin/env python3
"""
AI-powered PDF content extractor using multiple AI providers.
Supports: DeepSeek, Google Gemini, Groq, OpenRouter
"""

import json
import sys
import os
import re

try:
    import requests
except ImportError:
    print(json.dumps({"error": "requests not installed. Run: pip install requests"}), file=sys.stderr)
    sys.exit(1)

try:
    import fitz  # PyMuPDF
except ImportError:
    print(json.dumps({"error": "PyMuPDF not installed. Run: pip install PyMuPDF"}), file=sys.stderr)
    sys.exit(1)


# ─── Constants ──────────────────────────────────────────────────────────────

AI_PROVIDERS = {
    "deepseek": {
        "url": "https://api.deepseek.com/chat/completions",
        "model": "deepseek-chat",
    },
    "gemini": {
        "url": "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
        "is_gemini": True,
    },
    "groq": {
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "model": "llama-3.3-70b-versatile",
    },
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "model": "google/gemini-2.0-flash-exp:free",
    },
    # 国内AI
    "qwen": {  # 通义千问
        "url": "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
        "model": "qwen-turbo",
    },
    "doubao": {  # 豆包
        "url": "https://ark.cn-beijing.volces.com/api/v3/chat/completions",
        "model": "doubao-1.5-pro-32k",
    },
}

MAX_TEXT_LENGTH = 8000  # Max characters to send to AI


# ─── PDF Text Extraction ────────────────────────────────────────────────────

def extract_pdf_text(pdf_path: str) -> dict:
    """Extract text from key sections of a PDF."""
    doc = fitz.open(pdf_path)
    
    # First page (for metadata, abstract)
    first_page_text = ""
    if len(doc) > 0:
        first_page_text = doc[0].get_text("text")
    
    # Last few pages (for references)
    ref_text = ""
    ref_start = max(0, len(doc) - 5)
    for i in range(ref_start, len(doc)):
        ref_text += doc[i].get_text("text") + "\n"
    
    # All pages text (for summary, limited)
    full_text = ""
    for page in doc:
        full_text += page.get_text("text") + "\n"
        if len(full_text) > MAX_TEXT_LENGTH * 2:
            break
    
    doc.close()
    
    return {
        "first_page": first_page_text[:MAX_TEXT_LENGTH],
        "references_section": ref_text[:MAX_TEXT_LENGTH],
        "full_text": full_text[:MAX_TEXT_LENGTH],
    }


def extract_annotations_from_pdf(pdf_path: str) -> list:
    """Extract annotations from PDF."""
    doc = fitz.open(pdf_path)
    annotations = []
    
    for page_num in range(len(doc)):
        page = doc[page_num]
        if not page.annots():
            continue
        for annot in page.annots():
            annot_type = annot.type[1] if annot.type else "Unknown"
            rect = annot.rect
            
            content = ""
            if annot_type in ("Highlight", "Underline", "StrikeOut"):
                expanded = fitz.Rect(rect.x0 - 1, rect.y0 - 1, rect.x1 + 1, rect.y1 + 1)
                content = page.get_text("text", clip=expanded).strip()
                content = re.sub(r'[\r\n]+', ' ', content)
                content = re.sub(r'\s+', ' ', content).strip()
            
            note = ""
            info = annot.info
            if info:
                note = (info.get("content", "") or "").strip()
            
            if content or note:
                annotations.append({
                    "page": page_num + 1,
                    "type": annot_type,
                    "content": content,
                    "note": note,
                })
    
    doc.close()
    return annotations


# ─── AI Extraction ──────────────────────────────────────────────────────────

import time

def call_ai(provider: str, api_key: str, prompt: str, system_prompt: str = "") -> str:
    """Call AI API with a prompt. Supports multiple providers with retry logic."""
    if provider not in AI_PROVIDERS:
        return json.dumps({"error": f"不支持的AI提供商: {provider}"})
    
    config = AI_PROVIDERS[provider]
    max_retries = 3
    retry_delay = 2  # seconds
    
    for attempt in range(max_retries):
        try:
            if config.get("is_gemini"):
                # Gemini uses different API format
                url = f"{config['url']}?key={api_key}"
                contents = []
                if system_prompt:
                    contents.append({"role": "user", "parts": [{"text": system_prompt}]})
                    contents.append({"role": "model", "parts": [{"text": "好的，我会按照要求完成任务。"}]})
                contents.append({"role": "user", "parts": [{"text": prompt}]})
                
                payload = {
                    "contents": contents,
                    "generationConfig": {"temperature": 0.1, "maxOutputTokens": 4000}
                }
                
                response = requests.post(url, json=payload, timeout=60)
                response.raise_for_status()
                result = response.json()
                return result["candidates"][0]["content"]["parts"][0]["text"]
            
            else:
                # OpenAI-compatible format (DeepSeek, Groq, OpenRouter)
                headers = {
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {api_key}",
                }
                
                messages = []
                if system_prompt:
                    messages.append({"role": "system", "content": system_prompt})
                messages.append({"role": "user", "content": prompt})
                
                payload = {
                    "model": config["model"],
                    "messages": messages,
                    "temperature": 0.1,
                    "max_tokens": 4000,
                }
                
                response = requests.post(config["url"], headers=headers, json=payload, timeout=60)
                response.raise_for_status()
                result = response.json()
                return result["choices"][0]["message"]["content"]
                
        except requests.exceptions.Timeout:
            if attempt < max_retries - 1:
                time.sleep(retry_delay)
                continue
            return json.dumps({"error": "AI请求超时"})
        except requests.exceptions.HTTPError as e:
            if e.response.status_code == 429 and attempt < max_retries - 1:
                # Rate limited, wait and retry
                time.sleep(retry_delay * (attempt + 1))
                continue
            return json.dumps({"error": f"AI请求失败: {str(e)}"})
        except requests.exceptions.RequestException as e:
            if attempt < max_retries - 1:
                time.sleep(retry_delay)
                continue
            return json.dumps({"error": f"AI请求失败: {str(e)}"})


def extract_metadata_with_ai(provider: str, api_key: str, pdf_text: dict, filename: str) -> dict:
    """Use AI to extract paper metadata."""
    prompt = f"""请从以下论文内容中提取结构化信息。如果某项信息无法从内容中提取，请留空。

文件名：{filename}

=== 论文首页内容 ===
{pdf_text['first_page']}

请以JSON格式返回以下字段：
{{
    "title": "论文标题",
    "authors": ["作者1", "作者2"],
    "publication": "期刊名称",
    "year": 发表年份（整数）,
    "keywords": ["关键词1", "关键词2"],
    "abstract": "论文摘要（完整提取，不超过500字）",
    "topics": ["主题分类1", "主题分类2"]
}}

只返回JSON，不要其他文字。"""

    system_prompt = "你是一个学术论文信息提取助手。请准确提取论文的元数据，返回纯JSON格式。"
    
    response = call_ai(provider, api_key, prompt, system_prompt)
    
    try:
        # Try to parse JSON from response
        # Handle cases where AI wraps JSON in markdown code blocks
        json_match = re.search(r'```(?:json)?\s*([\s\S]*?)```', response)
        if json_match:
            response = json_match.group(1).strip()
        
        # Try to find JSON object
        json_match = re.search(r'\{[\s\S]*\}', response)
        if json_match:
            response = json_match.group(0)
        
        result = json.loads(response)
        return result
    except json.JSONDecodeError:
        return {"error": f"AI返回格式错误: {response[:200]}"}


def generate_summary_with_ai(provider: str, api_key: str, full_text: str) -> str:
    """Use AI to generate article structure summary."""
    prompt = f"""请对以下论文内容生成一个结构化的脉络总结。要求：

1. 用"##"标题分级
2. 包含以下部分：
   - **研究背景与问题**：本文要解决什么问题
   - **核心论点**：作者的主要观点（3-5个要点）
   - **论证结构**：文章的论证逻辑和篇章结构
   - **主要论据**：使用了哪些关键史料/材料
   - **创新与贡献**：本文的学术贡献
   - **结论**：作者的主要结论

请用简洁的学术语言，总字数控制在800字以内。

=== 论文内容 ===
{full_text}"""

    system_prompt = "你是一个学术论文分析助手。请生成结构清晰、语言精炼的论文脉络总结。"
    
    return call_ai(provider, api_key, prompt, system_prompt)


def extract_references_with_ai(provider: str, api_key: str, ref_text: str) -> list:
    """Use AI to extract important references."""
    prompt = f"""请从以下论文的参考文献部分中，提取最重要的参考文献（最多15条）。

选择标准：
1. 被本文多次引用的核心文献
2. 与本文主题最直接相关的文献
3. 同领域的重要经典文献

=== 参考文献内容 ===
{ref_text}

请以JSON数组格式返回，每条包含：
[{{"text": "完整的参考文献条目", "reason": "入选理由（简短）"}}]

只返回JSON数组，不要其他文字。"""

    system_prompt = "你是一个学术文献分析助手。请提取最重要的参考文献，返回纯JSON数组格式。"
    
    response = call_ai(provider, api_key, prompt, system_prompt)
    
    try:
        json_match = re.search(r'```(?:json)?\s*([\s\S]*?)```', response)
        if json_match:
            response = json_match.group(1).strip()
        json_match = re.search(r'\[[\s\S]*\]', response)
        if json_match:
            response = json_match.group(0)
        result = json.loads(response)
        return [item["text"] for item in result if "text" in item]
    except (json.JSONDecodeError, TypeError):
        return []


def organize_highlights_with_ai(provider: str, api_key: str, annotations: list, paper_title: str) -> str:
    """Use AI to organize and deduplicate highlights."""
    if not annotations:
        return ""
    
    # Format annotations for AI
    annot_text = ""
    for i, a in enumerate(annotations):
        annot_text += f"[{i+1}] (p.{a['page']}, {a['type']}) {a['content']}"
        if a['note']:
            annot_text += f" | 批注: {a['note']}"
        annot_text += "\n"
    
    prompt = f"""请对以下论文高亮摘录进行整理：

论文标题：{paper_title}

=== 高亮摘录 ===
{annot_text}

请执行以下操作：
1. **去重**：删除内容重复或高度相似的条目
2. **合并**：将同一主题的摘录合并在一起
3. **分类**：按主题/论点将摘录分组
4. **提炼**：为每个分组写一句概括

输出格式：
## 主题一：xxx
> 概括：xxx

- p.X: 精选摘录内容
- p.Y: 精选摘录内容

## 主题二：xxx
...

请用中文输出，保持学术语言风格。"""

    system_prompt = "你是一个学术阅读助手。请帮助整理论文高亮摘录，去重、分类、提炼要点。"
    
    return call_ai(provider, api_key, prompt, system_prompt)


# ─── Main Entry Point ───────────────────────────────────────────────────────

def main():
    if len(sys.argv) < 4:
        print(json.dumps({"error": "Usage: python ai-extractor.py <pdf_path> <provider> <api_key>"}), file=sys.stderr)
        sys.exit(1)
    
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')
    
    pdf_path = sys.argv[1]
    provider = sys.argv[2]
    api_key = sys.argv[3]
    filename = os.path.splitext(os.path.basename(pdf_path))[0]
    
    # Use temp file for output (avoids stdout truncation in Obsidian)
    import tempfile
    output_file = os.path.join(tempfile.gettempdir(), f"ai_extractor_result_{os.getpid()}.json")
    
    def write_progress(step, message):
        print(json.dumps({"step": step, "message": message}), file=sys.stderr, flush=True)
    
    try:
        write_progress("extracting_text", "正在提取PDF文本...")
        pdf_text = extract_pdf_text(pdf_path)
        annotations = extract_annotations_from_pdf(pdf_path)
        
        write_progress("extracting_metadata", "AI正在提取元数据...")
        metadata = extract_metadata_with_ai(provider, api_key, pdf_text, filename)
        
        if "error" in metadata:
            write_progress("error", metadata["error"])
            sys.exit(1)
        
        write_progress("generating_summary", "AI正在生成文章脉络...")
        summary = generate_summary_with_ai(provider, api_key, pdf_text['full_text'])
        
        write_progress("extracting_references", "AI正在提取参考文献...")
        references = extract_references_with_ai(provider, api_key, pdf_text['references_section'])
        
        organized_highlights = ""
        if annotations:
            write_progress("organizing_highlights", "AI正在整理高亮摘录...")
            organized_highlights = organize_highlights_with_ai(provider, api_key, annotations, metadata.get("title", ""))
        
        result = {
            "metadata": metadata,
            "summary": summary,
            "references": references,
            "organized_highlights": organized_highlights,
            "annotation_count": len(annotations),
        }
        
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
        
        # Print only the file path so Node.js can read it
        print(output_file)
        
    except Exception as e:
        write_progress("error", str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()
