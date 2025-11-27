# 钢结构模板JSON Schema

## 完整模板结构

```json
{
  "template_id": "string - 唯一标识符",
  "metadata": {
    "name": "string - 模板名称",
    "description": "string - 模板描述",
    "version": "string - 版本号，格式: X.Y",
    "createdDate": "string - ISO 8601格式创建日期",
    "author": "string - 作者",
    "tags": ["string[] - 标签数组"]
  },
  "layout_config": {
    "structure_type": "truss|wall - 结构类型",
    "type": "string - 具体类型(如warren, pratt, standard_frame等)",
    "type_strategy": "string - 类型策略",
    "connection_strategy": "string - 连接策略"
  },
  "layout_params": {
    "span": "number - 跨度(mm)",
    "height1": "number - 高度1(mm)",
    "height2": "number - 高度2(mm)",
    "numPanels": "number - 面板数量",
    "width": "number - 墙体宽度(mm)",
    "height": "number - 墙体高度(mm)",
    "studSpacing": "number - 立柱间距(mm)",
    "openingStudSpacing": "number - 开孔处立柱间距(mm)",
    "openings": "object[] - 开孔数组"
  },
  "member_configs": {
    "MEMBER_TYPE": {
      "profile_override": {
        "kind": "RECT|C|U|L|TUBE|SOLID - 截面类型",
        "params": {
          "depth": "number - 截面高度(mm)",
          "width": "number - 截面宽度(mm)",
          "thickness": "number - 板厚(mm)",
          "lip_length": "number - 唇边长度(mm)",
          "radius": "number - 圆角半径(mm)"
        }
      },
      "material_override": "string - 材料牌号(如S280, S355等)",
      "connection_rule_override": {
        "alignment": "start|center|end - 对齐方式",
        "start_anchor": "string - 起点锚点(WebCenter, FlangeTip, AxisCenter等)",
        "end_anchor": "string - 终点锚点",
        "rotation_deg": "number - 旋转角度(度)",
        "rule": "string - 连接规则类型"
      }
    }
  },
  "instantiation_params": {
    "required": ["string[] - 必需参数"],
    "optional": {
      "height": "auto|number - 高度处理",
      "numPanels": "auto|number - 面板数量处理",
      "material_grade": "string - 默认材料牌号"
    }
  },
  "validation_rules": {
    "aspect_ratio_range": "[number, number] - 高跨比范围",
    "panel_length_range": "[number, number] - 面板长度范围",
    "member_length_checks": "boolean - 是否进行杆件长度检查"
  },
  "output_config": {
    "ifc_version": "string - IFC版本",
    "svg_annotations": "boolean - 是否生成SVG标注",
    "member_list_format": "string - 杆件列表格式"
  }
}
```

## 杆件类型定义 (MEMBER_TYPE)

### 桁架结构
- `TOP_CHORD`: 上弦杆
- `BOTTOM_CHORD`: 下弦杆
- `WEB_DIAGONAL`: 斜腹杆
- `WEB_VERTICAL`: 竖腹杆

### 墙体结构
- `B_TRACK`: 底导轨
- `T_TRACK`: 顶导轨
- `FIELD_STUD`: 普通立柱
- `CRIPPLE_STUD`: 碎立柱
- `HEADER`: 过梁
- `SILL`: 窗台

## 截面类型定义

### RECT (矩形)
```json
{
  "kind": "RECT",
  "params": {
    "depth": "number - 高度",
    "width": "number - 宽度",
    "thickness": "number - 壁厚(空心管)"
  }
}
```

### C (C型钢)
```json
{
  "kind": "C",
  "params": {
    "depth": "number - 腹板高度",
    "width": "number - 翼缘宽度",
    "thickness": "number - 板厚",
    "lip_length": "number - 唇边长度"
  }
}
```

### U (U型钢)
```json
{
  "kind": "U",
  "params": {
    "depth": "number - 腹板高度",
    "width": "number - 翼缘宽度",
    "thickness": "number - 板厚",
    "lip_length": "number - 唇边长度"
  }
}
```

## 锚点类型定义

- `WebCenter`: 腹板中心
- `AxisCenter`: 几何中心轴
- `FlangeTip`: 翼缘端点
- `FaceCenter(+X/-X/+Y/-Y)`: 矩形截面各面中心

## 对齐方式定义

- `start`: 起点端点对齐
- `center`: 杆件中心对齐
- `end`: 终点端点对齐

## 示例模板

```json
{
  "template_id": "truss_warren_c80_2024",
  "metadata": {
    "name": "C80沃伦桁架",
    "description": "C80截面沃伦桁架，起点对齐",
    "version": "1.0",
    "createdDate": "2024-01-01T00:00:00Z",
    "author": "System",
    "tags": ["truss", "warren", "C80"]
  },
  "layout_config": {
    "structure_type": "truss",
    "type": "warren",
    "type_strategy": "warren",
    "connection_strategy": "standard"
  },
  "layout_params": {
    "span": 7000,
    "height1": 1000,
    "height2": 5000,
    "numPanels": 4
  },
  "member_configs": {
    "TOP_CHORD": {
      "profile_override": {
        "kind": "C",
        "params": {
          "depth": 80,
          "width": 41,
          "thickness": 1.5,
          "lip_length": 15
        }
      },
      "material_override": "S280",
      "connection_rule_override": {
        "alignment": "start",
        "start_anchor": "WebCenter",
        "end_anchor": "WebCenter",
        "rotation_deg": 270
      }
    },
    "BOTTOM_CHORD": {
      "profile_override": {
        "kind": "C",
        "params": {
          "depth": 80,
          "width": 41,
          "thickness": 1.5,
          "lip_length": 15
        }
      },
      "material_override": "S280",
      "connection_rule_override": {
        "alignment": "start",
        "start_anchor": "WebCenter",
        "end_anchor": "WebCenter",
        "rotation_deg": 90
      }
    }
  }
}
```