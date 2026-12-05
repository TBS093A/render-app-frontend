import React from 'react';
import { formatBytes } from '../../utils/format';

/** File picker with drag & drop; `files` is always an array. */
export function FileDrop({ name, label, files, onChange, multiple = false, accept }) {
    const take = (fileList) => {
        const picked = Array.from(fileList || []);
        if (picked.length) onChange(multiple ? picked : picked.slice(0, 1));
    };

    const summary = files.length
        ? files.map((file) => `${file.name} (${formatBytes(file.size)})`)
        : [multiple ? 'Drop files here or click to choose' : 'Drop a file here or click to choose'];

    return (
        <div className="form-field">
            {label && <label htmlFor={`file-${name}`}>{label}</label>}
            <div
                className="upload_input_container"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                    event.preventDefault();
                    take(event.dataTransfer.files);
                }}
            >
                {summary.map((line) => (
                    <p key={line}>{line}</p>
                ))}
                <input
                    id={`file-${name}`}
                    className="upload_input"
                    type="file"
                    multiple={multiple}
                    accept={accept}
                    onChange={(event) => take(event.target.files)}
                />
            </div>
        </div>
    );
}

export default FileDrop;
