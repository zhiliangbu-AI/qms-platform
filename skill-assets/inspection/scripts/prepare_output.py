#!/usr/bin/env python3
"""Prepare the output workbook path and copy the matching inspection template.

This script only performs filesystem operations: template discovery, date-based
naming, directory creation, and file copying. It never reads or writes Excel
cell content; delegate all workbook content operations to sheet-agent.

Usage:
  python prepare_output.py --product G9 --stage 成品
  python prepare_output.py --product G15 --stage 6个月留样 --product-name 环孢霉素
  python prepare_output.py --list-templates
"""

import argparse
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = Path(r"D:\质量部\检验数据模板")
OUTPUT_DIR = Path(r"D:\质量部\3-检验数据管理与分析Agent")
MASTER_NAME = "QC检验模板汇总.xlsx"
ASSET_MASTER = SKILL_DIR / "assets" / MASTER_NAME

PRODUCTS = {
    "g16": "G16", "他克莫司": "G16", "fk506": "G16",
    "g15": "G15", "环孢霉素": "G15", "环孢素": "G15", "csa": "G15",
    "g14": "G14", "霉酚酸": "G14", "mpa": "G14",
    "g9": "G9", "雷帕霉素": "G9", "sirolimus": "G9", "rapamycin": "G9",
}

STAGES = {
    "半成品": "半成品", "中间品": "半成品", "过程品": "半成品",
    "成品": "成品", "放行": "成品",
    "6个月留样": "6个月留样", "六个月留样": "6个月留样", "六个月检测": "6个月留样", "留样6个月": "6个月留样", "6月留样": "6个月留样",
    "12个月留样": "12个月留样", "十二个月留样": "12个月留样", "十二个月检测": "12个月留样", "留样12个月": "12个月留样", "12月留样": "12个月留样",
    "13个月留样": "13个月留样", "十三个月留样": "13个月留样", "十三个月检测": "13个月留样", "留样13个月": "13个月留样", "13月留样": "13个月留样",
}


def list_templates():
    result = []
    for directory in (TEMPLATE_DIR, SKILL_DIR / "assets"):
        if not directory.exists():
            continue
        for path in sorted(directory.glob("*.xlsx")):
            result.append({"path": str(path), "size": path.stat().st_size})
    return result


def normalize_product(raw):
    key = (raw or "").strip().lower()
    if key not in PRODUCTS:
        raise ValueError(f"无法识别产品：{raw}。可选：G16/G15/G14/G9 或对应中文名")
    return PRODUCTS[key]


def normalize_stage(raw):
    key = (raw or "").strip()
    if key not in STAGES:
        raise ValueError(f"无法识别检验阶段：{raw}。可选：半成品/成品/6个月留样/12个月留样/13个月留样")
    return STAGES[key]


def find_template(product, stage):
    candidates = [
        f"{product}-{stage}.xlsx",
        f"{product} {stage}.xlsx",
        f"{product}_{stage}.xlsx",
    ]
    if TEMPLATE_DIR.exists():
        for name in candidates:
            path = TEMPLATE_DIR / name
            if path.exists():
                return path, "模板库：产品-阶段专用模板"
        master = TEMPLATE_DIR / MASTER_NAME
        if master.exists():
            return master, "模板库：QC检验模板汇总.xlsx（按工作表选择）"
    if ASSET_MASTER.exists():
        return ASSET_MASTER, "技能内嵌主模板（按工作表选择）"
    raise FileNotFoundError("未找到任何可用模板，请检查模板目录或技能 assets 目录")


def prepare(product_raw, stage_raw, product_name=None):
    product = normalize_product(product_raw)
    stage = normalize_stage(stage_raw)
    template, source_kind = find_template(product, stage)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    date_str = datetime.now().strftime("%Y%m%d")
    label = product_name.strip() if product_name else product
    base = f"{label}-{stage}-{date_str}"
    output = OUTPUT_DIR / f"{base}.xlsx"
    suffix = 2
    while output.exists():
        output = OUTPUT_DIR / f"{base}-{suffix}.xlsx"
        suffix += 1

    shutil.copy2(template, output)
    return {
        "product": product,
        "stage": stage,
        "date": date_str,
        "template_source": str(template),
        "template_source_kind": source_kind,
        "output_path": str(output),
        "note": "工作簿内容尚未填写；请用 sheet-agent 按 references/template-map.md 回填并标注异常",
    }


def main():
    parser = argparse.ArgumentParser(description="检验数据回填输出文件预处理")
    parser.add_argument("--product", help="G16/G15/G14/G9 或产品中文名")
    parser.add_argument("--stage", help="半成品/成品/6个月留样/12个月留样/13个月留样")
    parser.add_argument("--product-name", help="可选：文件名中使用的产品显示名，如 环孢霉素")
    parser.add_argument("--list-templates", action="store_true", help="列出可用模板")
    args = parser.parse_args()

    try:
        if args.list_templates:
            print(json.dumps({"templates": list_templates()}, ensure_ascii=False, indent=2))
            return
        if not args.product or not args.stage:
            parser.error("需要同时提供 --product 与 --stage")
        print(json.dumps(prepare(args.product, args.stage, args.product_name), ensure_ascii=False, indent=2))
    except (ValueError, FileNotFoundError, OSError) as exc:
        print(json.dumps({"error": str(exc)}, ensure_ascii=False), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
